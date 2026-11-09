import pytest
from django.test import Client

from accounts.models import User

pytestmark = pytest.mark.django_db

MOT_DE_PASSE = "Un-mot-de-passe-solide-42"


@pytest.fixture
def client():
    # Par défaut, le client de test ignore le CSRF : on le réactive pour tester la vraie protection.
    return Client(enforce_csrf_checks=True)


def demander_jeton(client):
    return client.get("/api/auth/csrf").json()["csrf_token"]


def s_inscrire(client, donnees, avec_jeton=True):
    entetes = {"HTTP_X_CSRFTOKEN": demander_jeton(client)} if avec_jeton else {}
    return client.post(
        "/api/auth/inscription",
        data=donnees,
        content_type="application/json",
        **entetes,
    )


def donnees_valides(**changements):
    donnees = {
        "email": "joueur@example.com",
        "pseudo": "Joueur",
        "password": MOT_DE_PASSE,
    }
    return {**donnees, **changements}


# --- Jeton CSRF ---


def test_le_jeton_csrf_est_donne_et_le_cookie_pose(client):
    reponse = client.get("/api/auth/csrf")
    assert reponse.status_code == 200
    assert reponse.json()["csrf_token"]
    assert "csrftoken" in reponse.cookies


def test_inscription_sans_jeton_csrf_refusee(client):
    reponse = s_inscrire(client, donnees_valides(), avec_jeton=False)
    assert reponse.status_code == 403
    assert reponse.json() == {"detail": "Jeton CSRF manquant ou invalide."}
    assert not User.objects.exists()


def test_inscription_avec_un_faux_jeton_csrf_refusee(client):
    demander_jeton(client)
    reponse = client.post(
        "/api/auth/inscription",
        data=donnees_valides(),
        content_type="application/json",
        HTTP_X_CSRFTOKEN="faux-jeton",
    )
    assert reponse.status_code == 403
    assert not User.objects.exists()


# --- Inscription réussie ---


def test_inscription_valide(client):
    reponse = s_inscrire(client, donnees_valides())
    assert reponse.status_code == 201
    corps = reponse.json()
    assert corps["email"] == "joueur@example.com"
    assert corps["pseudo"] == "Joueur"
    assert corps["est_admin"] is False
    user = User.objects.get(email="joueur@example.com")
    assert corps["id"] == user.pk
    assert user.check_password(MOT_DE_PASSE)


def test_la_reponse_ne_contient_jamais_le_mot_de_passe(client):
    corps = s_inscrire(client, donnees_valides()).json()
    assert "password" not in corps
    assert MOT_DE_PASSE not in str(corps)


def test_le_joueur_est_connecte_apres_l_inscription(client):
    reponse = s_inscrire(client, donnees_valides())
    assert client.session["_auth_user_id"] == str(reponse.json()["id"])


def test_l_email_est_normalise(client):
    s_inscrire(
        client, donnees_valides(email="  Joueur@Example.COM ", pseudo=" Joueur ")
    )
    user = User.objects.get()
    assert user.email == "joueur@example.com"
    assert user.pseudo == "Joueur"


def test_les_champs_en_trop_sont_ignores(client):
    # Un visiteur ne doit pas pouvoir s'attribuer des droits en les ajoutant à sa requête.
    s_inscrire(client, donnees_valides(is_staff=True, is_superuser=True))
    user = User.objects.get()
    assert not user.is_staff
    assert not user.is_superuser


# --- Données refusées (422) ---


def test_email_deja_utilise(client):
    User.objects.create_user("joueur@example.com", "Autre", MOT_DE_PASSE)
    reponse = s_inscrire(client, donnees_valides(email="JOUEUR@example.com"))
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["email"] == [
        "Cette adresse e-mail est déjà utilisée."
    ]
    assert User.objects.count() == 1


def test_pseudo_deja_utilise_sans_tenir_compte_de_la_casse(client):
    User.objects.create_user("autre@example.com", "Lea", MOT_DE_PASSE)
    reponse = s_inscrire(client, donnees_valides(pseudo="lea"))
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["pseudo"] == ["Ce pseudo est déjà utilisé."]


def test_email_invalide(client):
    reponse = s_inscrire(client, donnees_valides(email="pas-un-email"))
    assert reponse.status_code == 422
    assert "email" in reponse.json()["erreurs"]


@pytest.mark.parametrize("pseudo", ["ab", "avec espace", "a" * 31])
def test_pseudo_invalide(client, pseudo):
    reponse = s_inscrire(client, donnees_valides(pseudo=pseudo))
    assert reponse.status_code == 422
    assert "pseudo" in reponse.json()["erreurs"]


def test_mot_de_passe_trop_courant_message_en_francais(client):
    reponse = s_inscrire(client, donnees_valides(password="12345678"))
    assert reponse.status_code == 422
    messages = reponse.json()["erreurs"]["password"]
    assert "Ce mot de passe est trop courant." in messages


def test_mot_de_passe_trop_court(client):
    reponse = s_inscrire(client, donnees_valides(password="Ab1!"))
    assert reponse.status_code == 422
    assert "password" in reponse.json()["erreurs"]


def test_mot_de_passe_trop_proche_du_pseudo(client):
    reponse = s_inscrire(
        client, donnees_valides(pseudo="Joueurnumero1", password="joueurnumero1")
    )
    assert reponse.status_code == 422
    assert "password" in reponse.json()["erreurs"]


def test_mot_de_passe_trop_long(client):
    reponse = s_inscrire(client, donnees_valides(password="a" * 129))
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["password"] == ["Ce champ est trop long."]


def test_champs_manquants(client):
    reponse = s_inscrire(client, {})
    assert reponse.status_code == 422
    assert reponse.json() == {
        "detail": "Données invalides.",
        "erreurs": {
            "email": ["Ce champ est obligatoire."],
            "pseudo": ["Ce champ est obligatoire."],
            "password": ["Ce champ est obligatoire."],
        },
    }
