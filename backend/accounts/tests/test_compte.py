import pytest
from django.core import mail
from django.test import Client

from accounts.limites import ECHECS_CONNEXION_PAR_EMAIL
from accounts.models import User
from game.models import Theme

pytestmark = pytest.mark.django_db

EMAIL = "joueur@example.com"
MOT_DE_PASSE = "Un-mot-de-passe-solide-42"
NOUVEAU_MOT_DE_PASSE = "Un-autre-mot-de-passe-solide-77"
TROP_DE_TENTATIVES = {"detail": "Trop de tentatives. Réessaie dans quelques minutes."}


@pytest.fixture
def client():
    # Le client de test ignore le CSRF par défaut : on le réactive comme en vrai.
    return Client(enforce_csrf_checks=True)


@pytest.fixture
def joueur():
    return User.objects.create_user(EMAIL, "Joueur", MOT_DE_PASSE, email_verifie=True)


@pytest.fixture
def connecte(client, joueur):
    poster(client, "/api/auth/connexion", {"email": EMAIL, "password": MOT_DE_PASSE})
    return client


def poster(client, chemin, donnees=None, avec_jeton=True):
    entetes = {}
    if avec_jeton:
        entetes["HTTP_X_CSRFTOKEN"] = client.get("/api/auth/csrf").json()["csrf_token"]
    return client.post(
        chemin, data=donnees or {}, content_type="application/json", **entetes
    )


def changer_pseudo(client, pseudo, **kw):
    return poster(client, "/api/auth/compte/pseudo", {"pseudo": pseudo}, **kw)


def changer_email(client, email, password=MOT_DE_PASSE, **kw):
    return poster(
        client, "/api/auth/compte/email", {"email": email, "password": password}, **kw
    )


def changer_mot_de_passe(
    client, actuel=MOT_DE_PASSE, nouveau=NOUVEAU_MOT_DE_PASSE, **kw
):
    donnees = {"password_actuel": actuel, "nouveau_password": nouveau}
    return poster(client, "/api/auth/compte/mot-de-passe", donnees, **kw)


def supprimer(client, password=MOT_DE_PASSE, **kw):
    return poster(client, "/api/auth/compte/suppression", {"password": password}, **kw)


# --- Toutes les actions exigent d'être connecté et un jeton CSRF ---

ACTIONS = [
    ("/api/auth/compte/pseudo", {"pseudo": "Nouveau"}),
    ("/api/auth/compte/email", {"email": "a@example.com", "password": MOT_DE_PASSE}),
    (
        "/api/auth/compte/mot-de-passe",
        {"password_actuel": MOT_DE_PASSE, "nouveau_password": NOUVEAU_MOT_DE_PASSE},
    ),
    ("/api/auth/compte/suppression", {"password": MOT_DE_PASSE}),
]


@pytest.mark.parametrize(("chemin", "donnees"), ACTIONS)
def test_refuse_un_visiteur(client, joueur, chemin, donnees):
    reponse = poster(client, chemin, donnees)
    assert reponse.status_code == 401
    assert reponse.json() == {"detail": "Non connecté."}


@pytest.mark.parametrize(("chemin", "donnees"), ACTIONS)
def test_refuse_sans_jeton_csrf(connecte, chemin, donnees):
    reponse = poster(connecte, chemin, donnees, avec_jeton=False)
    assert reponse.status_code == 403


# --- Pseudo ---


def test_changer_de_pseudo(connecte, joueur):
    reponse = changer_pseudo(connecte, "  Nouveau-Nom ")
    assert reponse.status_code == 200
    assert reponse.json()["pseudo"] == "Nouveau-Nom"
    joueur.refresh_from_db()
    assert joueur.pseudo == "Nouveau-Nom"


def test_changer_la_casse_de_son_propre_pseudo(connecte, joueur):
    assert changer_pseudo(connecte, "JOUEUR").status_code == 200


def test_pseudo_pris_par_un_autre_sans_tenir_compte_de_la_casse(connecte, joueur):
    User.objects.create_user("autre@example.com", "Lea", MOT_DE_PASSE)
    reponse = changer_pseudo(connecte, "lea")
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["pseudo"] == ["Ce pseudo est déjà utilisé."]
    joueur.refresh_from_db()
    assert joueur.pseudo == "Joueur"


@pytest.mark.parametrize("pseudo", ["ab", "avec espace", "a" * 31, ""])
def test_pseudo_invalide(connecte, joueur, pseudo):
    reponse = changer_pseudo(connecte, pseudo)
    assert reponse.status_code == 422
    assert "pseudo" in reponse.json()["erreurs"]
    joueur.refresh_from_db()
    assert joueur.pseudo == "Joueur"


def test_changer_de_pseudo_ne_touche_pas_au_reste(connecte, joueur):
    changer_pseudo(connecte, "Nouveau")
    joueur.refresh_from_db()
    assert joueur.email == EMAIL
    assert joueur.email_verifie is True
    assert joueur.check_password(MOT_DE_PASSE)


# --- E-mail ---


def test_changer_d_email_demande_une_nouvelle_verification(connecte, joueur):
    reponse = changer_email(connecte, "  Nouveau@Example.com ")
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps["email"] == "nouveau@example.com"
    assert corps["email_verifie"] is False
    joueur.refresh_from_db()
    assert joueur.email == "nouveau@example.com"
    assert joueur.email_verifie is False


def test_le_lien_part_vers_la_nouvelle_adresse_et_un_avis_vers_l_ancienne(connecte):
    changer_email(connecte, "nouveau@example.com")
    destinataires = {tuple(message.to): message for message in mail.outbox}
    assert "/verification-email?jeton=" in destinataires[("nouveau@example.com",)].body
    assert "nouveau@example.com" in destinataires[(EMAIL,)].body


def test_on_reste_connecte_apres_un_changement_d_email(connecte):
    changer_email(connecte, "nouveau@example.com")
    assert connecte.get("/api/auth/moi").status_code == 200


def test_changer_d_email_avec_un_mauvais_mot_de_passe(connecte, joueur):
    reponse = changer_email(
        connecte, "nouveau@example.com", password="mauvais-mot-de-passe"
    )
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["password"] == ["Mot de passe incorrect."]
    joueur.refresh_from_db()
    assert joueur.email == EMAIL
    assert mail.outbox == []


def test_email_deja_utilise(connecte, joueur):
    User.objects.create_user("pris@example.com", "Autre", MOT_DE_PASSE)
    reponse = changer_email(connecte, "PRIS@example.com")
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["email"] == [
        "Cette adresse e-mail est déjà utilisée."
    ]
    joueur.refresh_from_db()
    assert joueur.email == EMAIL


def test_email_invalide(connecte):
    reponse = changer_email(connecte, "pas-un-email")
    assert reponse.status_code == 422
    assert "email" in reponse.json()["erreurs"]


def test_garder_la_meme_adresse(connecte):
    reponse = changer_email(connecte, EMAIL.upper())
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["email"] == ["C'est déjà ton adresse e-mail."]
    assert mail.outbox == []


# --- Mot de passe ---


def test_changer_de_mot_de_passe(connecte, joueur):
    reponse = changer_mot_de_passe(connecte)
    assert reponse.status_code == 204
    joueur.refresh_from_db()
    assert joueur.check_password(NOUVEAU_MOT_DE_PASSE)
    assert not joueur.check_password(MOT_DE_PASSE)


# Protège : changer son mot de passe ne doit pas déconnecter le joueur qui vient de le faire.
def test_on_reste_connecte_apres_un_changement_de_mot_de_passe(connecte):
    changer_mot_de_passe(connecte)
    assert connecte.get("/api/auth/moi").status_code == 200


# Protège : les autres appareils, eux, sont déconnectés (utile si le compte était piraté).
def test_les_autres_sessions_sont_fermees(connecte, joueur):
    autre = Client(enforce_csrf_checks=True)
    poster(autre, "/api/auth/connexion", {"email": EMAIL, "password": MOT_DE_PASSE})
    assert autre.get("/api/auth/moi").status_code == 200
    changer_mot_de_passe(connecte)
    assert autre.get("/api/auth/moi").status_code == 401


def test_changer_de_mot_de_passe_avec_un_mauvais_mot_de_passe_actuel(connecte, joueur):
    reponse = changer_mot_de_passe(connecte, actuel="mauvais-mot-de-passe")
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["password_actuel"] == ["Mot de passe incorrect."]
    joueur.refresh_from_db()
    assert joueur.check_password(MOT_DE_PASSE)


def test_nouveau_mot_de_passe_trop_courant(connecte, joueur):
    reponse = changer_mot_de_passe(connecte, nouveau="12345678")
    assert reponse.status_code == 422
    assert (
        "Ce mot de passe est trop courant."
        in reponse.json()["erreurs"]["nouveau_password"]
    )
    joueur.refresh_from_db()
    assert joueur.check_password(MOT_DE_PASSE)


def test_nouveau_mot_de_passe_trop_long(connecte):
    reponse = changer_mot_de_passe(connecte, nouveau="a" * 129)
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["nouveau_password"] == ["Ce champ est trop long."]


# --- Suppression ---


def test_supprimer_son_compte(connecte, joueur):
    reponse = supprimer(connecte)
    assert reponse.status_code == 204
    assert not User.objects.filter(pk=joueur.pk).exists()
    assert connecte.get("/api/auth/moi").status_code == 401


def test_supprimer_avec_un_mauvais_mot_de_passe(connecte, joueur):
    reponse = supprimer(connecte, password="mauvais-mot-de-passe")
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["password"] == ["Mot de passe incorrect."]
    assert User.objects.filter(pk=joueur.pk).exists()


def test_supprimer_son_compte_ne_touche_pas_aux_autres(connecte):
    autre = User.objects.create_user("autre@example.com", "Autre", MOT_DE_PASSE)
    supprimer(connecte)
    assert User.objects.filter(pk=autre.pk).exists()


def test_on_peut_se_reinscrire_avec_la_meme_adresse_apres_suppression(connecte, client):
    supprimer(connecte)
    reponse = poster(
        client,
        "/api/auth/inscription",
        {"email": EMAIL, "pseudo": "Joueur", "password": MOT_DE_PASSE},
    )
    assert reponse.status_code == 201


# --- Limite des essais de mot de passe ---


# Protège : quelqu'un qui a volé une session ne peut pas deviner le mot de passe depuis ces pages.
@pytest.mark.parametrize(
    "action",
    [
        lambda c: changer_email(
            c, "nouveau@example.com", password="mauvais-mot-de-passe"
        ),
        lambda c: changer_mot_de_passe(c, actuel="mauvais-mot-de-passe"),
        lambda c: supprimer(c, password="mauvais-mot-de-passe"),
    ],
    ids=["email", "mot-de-passe", "suppression"],
)
def test_les_essais_de_mot_de_passe_sont_limites(connecte, joueur, action):
    for _ in range(ECHECS_CONNEXION_PAR_EMAIL.maximum):
        assert action(connecte).status_code == 422
    assert action(connecte).status_code == 429
    # Même le bon mot de passe est refusé pendant le blocage.
    reponse = supprimer(connecte)
    assert reponse.status_code == 429
    assert reponse.json() == TROP_DE_TENTATIVES
    assert User.objects.filter(pk=joueur.pk).exists()


def test_supprimer_son_compte_efface_ses_idees_de_theme(connecte, joueur):
    theme = Theme.objects.create(
        nom="Crypte",
        idee="la maison de ma grand-mère à Namur",
        accroche="a",
        description="d",
        ambiance="a",
        antagoniste="x",
        cree_par=joueur,
    )
    supprimer(connecte)
    theme.refresh_from_db()
    assert theme.idee == ""
    assert theme.cree_par is None


def test_supprimer_son_compte_efface_ses_personnages_chez_les_agents(
    connecte, joueur, monkeypatch
):
    from game import api_donjon
    from game.models import ProfilDonjon

    ProfilDonjon.objects.create(joueur=joueur, pseudo="Ombre", cle_agents="perso-1")
    ProfilDonjon.objects.create(joueur=joueur, pseudo="Braise", cle_agents="perso-2")
    oublies = []
    monkeypatch.setattr(
        api_donjon,
        "appeler_agent",
        lambda outil, **arguments: oublies.append((outil, arguments["joueur_id"])),
    )
    assert supprimer(connecte).status_code == 204
    assert sorted(oublies) == [
        ("oublier_joueur", "perso-1"),
        ("oublier_joueur", "perso-2"),
    ]
