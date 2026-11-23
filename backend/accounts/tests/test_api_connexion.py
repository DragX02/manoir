from datetime import datetime, timedelta

import pytest
from django.test import Client

from accounts.models import User

pytestmark = pytest.mark.django_db

EMAIL = "joueur@example.com"
MOT_DE_PASSE = "Un-mot-de-passe-solide-42"


@pytest.fixture
def client():
    # Par défaut, le client de test ignore le CSRF : on le réactive pour tester la vraie protection.
    return Client(enforce_csrf_checks=True)


@pytest.fixture
def joueur():
    return User.objects.create_user(EMAIL, "Joueur", MOT_DE_PASSE)


def entetes_csrf(client):
    return {"HTTP_X_CSRFTOKEN": client.get("/api/auth/csrf").json()["csrf_token"]}


def se_connecter(client, donnees, avec_jeton=True):
    entetes = entetes_csrf(client) if avec_jeton else {}
    return client.post(
        "/api/auth/connexion",
        data=donnees,
        content_type="application/json",
        **entetes,
    )


def identifiants(**changements):
    return {"email": EMAIL, "password": MOT_DE_PASSE, **changements}


# --- Connexion ---


def test_connexion_valide(client, joueur):
    reponse = se_connecter(client, identifiants())
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps == {
        "id": joueur.pk,
        "email": EMAIL,
        "pseudo": "Joueur",
        "est_admin": False,
        "email_verifie": False,
        "inscrit_le": corps["inscrit_le"],
    }
    # La date d'inscription est celle du compte, pas celle de la connexion.
    # (le JSON garde les millisecondes seulement, d'où la tolérance)
    ecart = datetime.fromisoformat(corps["inscrit_le"]) - joueur.date_joined
    assert abs(ecart) < timedelta(seconds=1)
    assert client.session["_auth_user_id"] == str(joueur.pk)


def test_la_connexion_ne_tient_pas_compte_de_la_casse_de_l_email(client, joueur):
    reponse = se_connecter(client, identifiants(email="  JOUEUR@Example.com "))
    assert reponse.status_code == 200


def test_connexion_sans_jeton_csrf_refusee(client, joueur):
    reponse = se_connecter(client, identifiants(), avec_jeton=False)
    assert reponse.status_code == 403
    assert "_auth_user_id" not in client.session


def test_mauvais_mot_de_passe(client, joueur):
    reponse = se_connecter(client, identifiants(password="Mauvais-mot-de-passe-1"))
    assert reponse.status_code == 401
    assert reponse.json() == {"detail": "E-mail ou mot de passe incorrect."}
    assert "_auth_user_id" not in client.session


def test_compte_inexistant_meme_message_que_mauvais_mot_de_passe(client, joueur):
    reponse = se_connecter(client, identifiants(email="inconnu@example.com"))
    assert reponse.status_code == 401
    assert reponse.json() == {"detail": "E-mail ou mot de passe incorrect."}


def test_compte_desactive_refuse(client, joueur):
    joueur.is_active = False
    joueur.save()
    reponse = se_connecter(client, identifiants())
    assert reponse.status_code == 401
    assert "_auth_user_id" not in client.session


def test_connexion_champs_manquants(client):
    reponse = se_connecter(client, {})
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"] == {
        "email": ["Ce champ est obligatoire."],
        "password": ["Ce champ est obligatoire."],
    }


def test_connexion_mot_de_passe_trop_long(client):
    reponse = se_connecter(client, identifiants(password="a" * 129))
    assert reponse.status_code == 422


def test_un_admin_est_reconnu_a_la_connexion(client, joueur):
    from django.contrib.auth.models import Group

    from accounts.models import NOM_GROUPE_ADMIN

    groupe, _ = Group.objects.get_or_create(name=NOM_GROUPE_ADMIN)
    joueur.groups.add(groupe)
    assert se_connecter(client, identifiants()).json()["est_admin"] is True


# --- Déconnexion ---


def test_deconnexion(client, joueur):
    se_connecter(client, identifiants())
    reponse = client.post("/api/auth/deconnexion", **entetes_csrf(client))
    assert reponse.status_code == 204
    assert "_auth_user_id" not in client.session


def test_deconnexion_sans_jeton_csrf_refusee(client, joueur):
    se_connecter(client, identifiants())
    reponse = client.post("/api/auth/deconnexion")
    assert reponse.status_code == 403
    assert client.session["_auth_user_id"] == str(joueur.pk)


def test_deconnexion_sans_etre_connecte(client):
    reponse = client.post("/api/auth/deconnexion", **entetes_csrf(client))
    assert reponse.status_code == 204


# --- Utilisateur courant ---


def test_moi_connecte(client, joueur):
    se_connecter(client, identifiants())
    reponse = client.get("/api/auth/moi")
    assert reponse.status_code == 200
    assert reponse.json()["email"] == EMAIL


def test_moi_non_connecte(client):
    reponse = client.get("/api/auth/moi")
    assert reponse.status_code == 401
    assert reponse.json() == {"detail": "Non connecté."}


def test_moi_apres_deconnexion(client, joueur):
    se_connecter(client, identifiants())
    client.post("/api/auth/deconnexion", **entetes_csrf(client))
    assert client.get("/api/auth/moi").status_code == 401
