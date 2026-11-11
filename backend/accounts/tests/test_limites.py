import pytest
from django.core.cache import cache
from django.test import Client, RequestFactory

from accounts.limites import (
    ECHECS_CONNEXION_PAR_EMAIL,
    ECHECS_CONNEXION_PAR_IP,
    INSCRIPTIONS_PAR_IP,
    Limite,
    adresse_ip,
)
from accounts.models import User

pytestmark = pytest.mark.django_db

EMAIL = "joueur@example.com"
MOT_DE_PASSE = "Un-mot-de-passe-solide-42"
TROP_DE_TENTATIVES = {"detail": "Trop de tentatives. Réessaie dans quelques minutes."}


@pytest.fixture
def client():
    # Le client de test ignore le CSRF par défaut : on le réactive comme en vrai.
    return Client(enforce_csrf_checks=True)


@pytest.fixture
def joueur():
    return User.objects.create_user(EMAIL, "Joueur", MOT_DE_PASSE)


def poster(client, chemin, donnees, ip="1.2.3.4"):
    jeton = client.get("/api/auth/csrf").json()["csrf_token"]
    return client.post(
        chemin,
        data=donnees,
        content_type="application/json",
        HTTP_X_CSRFTOKEN=jeton,
        REMOTE_ADDR=ip,
    )


def se_connecter(client, mot_de_passe, email=EMAIL, ip="1.2.3.4"):
    return poster(
        client,
        "/api/auth/connexion",
        {"email": email, "password": mot_de_passe},
        ip=ip,
    )


def s_inscrire(client, numero, ip="1.2.3.4"):
    return poster(
        client,
        "/api/auth/inscription",
        {
            "email": f"joueur{numero}@example.com",
            "pseudo": f"Joueur{numero}",
            "password": MOT_DE_PASSE,
        },
        ip=ip,
    )


# --- Le compteur ---


def test_la_limite_est_atteinte_apres_le_maximum():
    limite = Limite("essai", maximum=3, duree=60)
    for _ in range(2):
        limite.compter("a")
    assert not limite.atteinte("a")
    limite.compter("a")
    assert limite.atteinte("a")


def test_chaque_identifiant_a_son_compteur():
    limite = Limite("essai", maximum=1, duree=60)
    limite.compter("a")
    assert limite.atteinte("a")
    assert not limite.atteinte("b")


def test_oublier_remet_le_compteur_a_zero():
    limite = Limite("essai", maximum=1, duree=60)
    limite.compter("a")
    limite.oublier("a")
    assert not limite.atteinte("a")


def test_le_compteur_expire():
    limite = Limite("essai", maximum=1, duree=60)
    limite.compter("a")
    cache.clear()  # équivalent d'un compteur dont la durée est écoulée
    assert not limite.atteinte("a")


def test_les_limites_ne_se_melangent_pas():
    une = Limite("une", maximum=1, duree=60)
    autre = Limite("autre", maximum=1, duree=60)
    une.compter("a")
    assert not autre.atteinte("a")


# --- Adresse IP ---


def requete(**meta):
    return RequestFactory().get("/", **meta)


def test_adresse_ip_sans_proxy(settings):
    settings.NOMBRE_DE_PROXYS = 0
    # Sans proxy de confiance, X-Forwarded-For est ignoré : il est falsifiable par le visiteur.
    reponse = requete(REMOTE_ADDR="1.1.1.1", HTTP_X_FORWARDED_FOR="9.9.9.9")
    assert adresse_ip(reponse) == "1.1.1.1"


def test_adresse_ip_derriere_un_proxy(settings):
    settings.NOMBRE_DE_PROXYS = 1
    reponse = requete(REMOTE_ADDR="10.0.0.1", HTTP_X_FORWARDED_FOR="2.2.2.2")
    assert adresse_ip(reponse) == "2.2.2.2"


def test_adresse_ip_ignore_les_adresses_falsifiees_par_le_visiteur(settings):
    settings.NOMBRE_DE_PROXYS = 2
    # Le visiteur a écrit « 9.9.9.9 » ; nos deux proxys ont ajouté les deux dernières adresses.
    transmises = "9.9.9.9, 2.2.2.2, 10.0.0.5"
    reponse = requete(REMOTE_ADDR="10.0.0.1", HTTP_X_FORWARDED_FOR=transmises)
    assert adresse_ip(reponse) == "2.2.2.2"


def test_adresse_ip_sans_en_tete_retombe_sur_remote_addr(settings):
    settings.NOMBRE_DE_PROXYS = 2
    assert adresse_ip(requete(REMOTE_ADDR="1.1.1.1")) == "1.1.1.1"


# --- Connexion ---


def test_connexion_bloquee_apres_trop_d_echecs_sur_un_compte(client, joueur):
    for _ in range(ECHECS_CONNEXION_PAR_EMAIL.maximum):
        # Une IP différente à chaque fois : seule la limite par compte peut bloquer.
        se_connecter(client, "mauvais-mot-de-passe", ip=f"5.5.5.{_}")
    reponse = se_connecter(client, "mauvais-mot-de-passe", ip="6.6.6.6")
    assert reponse.status_code == 429
    assert reponse.json() == TROP_DE_TENTATIVES


# Protège : un attaquant ne peut pas deviner le mot de passe en continuant après le blocage.
def test_le_bon_mot_de_passe_est_refuse_pendant_le_blocage(client, joueur):
    for _ in range(ECHECS_CONNEXION_PAR_EMAIL.maximum):
        se_connecter(client, "mauvais-mot-de-passe")
    reponse = se_connecter(client, MOT_DE_PASSE)
    assert reponse.status_code == 429
    assert "_auth_user_id" not in client.session


def test_connexion_bloquee_apres_trop_d_echecs_depuis_une_ip(client, joueur):
    # Des comptes différents à chaque fois : seule la limite par IP peut bloquer.
    for numero in range(ECHECS_CONNEXION_PAR_IP.maximum):
        se_connecter(client, "mauvais", email=f"inconnu{numero}@example.com")
    reponse = se_connecter(client, MOT_DE_PASSE)
    assert reponse.status_code == 429


def test_le_blocage_d_une_ip_ne_touche_pas_les_autres(client, joueur):
    for numero in range(ECHECS_CONNEXION_PAR_IP.maximum):
        se_connecter(client, "mauvais", email=f"inconnu{numero}@example.com")
    assert se_connecter(client, MOT_DE_PASSE, ip="7.7.7.7").status_code == 200


def test_une_connexion_reussie_remet_le_compteur_du_compte_a_zero(client, joueur):
    for _ in range(ECHECS_CONNEXION_PAR_EMAIL.maximum - 1):
        se_connecter(client, "mauvais-mot-de-passe")
    assert se_connecter(client, MOT_DE_PASSE).status_code == 200
    # Sans la remise à zéro, cet échec serait le dixième et le prochain essai serait bloqué.
    se_connecter(client, "mauvais-mot-de-passe")
    assert se_connecter(client, MOT_DE_PASSE).status_code == 200


def test_la_casse_de_l_email_ne_contourne_pas_la_limite(client, joueur):
    for numero in range(ECHECS_CONNEXION_PAR_EMAIL.maximum):
        se_connecter(
            client, "mauvais", email="  JOUEUR@Example.com ", ip=f"5.5.5.{numero}"
        )
    assert se_connecter(client, MOT_DE_PASSE, ip="6.6.6.6").status_code == 429


def test_les_connexions_reussies_ne_comptent_pas_comme_echecs(client, joueur):
    for _ in range(ECHECS_CONNEXION_PAR_IP.maximum + 5):
        assert se_connecter(client, MOT_DE_PASSE).status_code == 200


# --- Inscription ---


def test_inscription_bloquee_apres_trop_de_tentatives(client):
    for numero in range(INSCRIPTIONS_PAR_IP.maximum):
        assert s_inscrire(client, numero).status_code == 201
    reponse = s_inscrire(client, 99)
    assert reponse.status_code == 429
    assert reponse.json() == TROP_DE_TENTATIVES
    assert not User.objects.filter(pseudo="Joueur99").exists()


def test_les_inscriptions_refusees_comptent_aussi(client):
    for _ in range(INSCRIPTIONS_PAR_IP.maximum):
        reponse = poster(
            client,
            "/api/auth/inscription",
            {"email": "pas-un-email", "pseudo": "Joueur", "password": MOT_DE_PASSE},
        )
        assert reponse.status_code == 422
    assert s_inscrire(client, 1).status_code == 429


def test_le_blocage_des_inscriptions_ne_touche_pas_les_autres_ip(client):
    for numero in range(INSCRIPTIONS_PAR_IP.maximum):
        s_inscrire(client, numero)
    assert s_inscrire(client, 99, ip="8.8.8.8").status_code == 201


# Protège : une requête sans jeton CSRF est refusée avant d'être comptée, sinon un site
# tiers pourrait bloquer l'inscription d'un visiteur en lui faisant envoyer des requêtes.
def test_les_requetes_sans_jeton_csrf_ne_comptent_pas(client):
    for _ in range(INSCRIPTIONS_PAR_IP.maximum + 5):
        reponse = client.post(
            "/api/auth/inscription",
            data={},
            content_type="application/json",
            REMOTE_ADDR="1.2.3.4",
        )
        assert reponse.status_code == 403
    assert s_inscrire(client, 1).status_code == 201
