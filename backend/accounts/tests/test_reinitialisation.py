import re
from datetime import datetime, timedelta
from urllib.parse import parse_qs, urlparse

import pytest
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core import mail
from django.test import Client

from accounts.limites import (
    DEMANDES_REINITIALISATION_PAR_EMAIL,
    ECHECS_CONNEXION_PAR_EMAIL,
)
from accounts.models import User
from accounts.reinitialisation import (
    envoyer_reinitialisation_sans_echec,
    lien_de_reinitialisation,
    utilisateur_du_lien,
)

pytestmark = pytest.mark.django_db

EMAIL = "joueur@example.com"
MOT_DE_PASSE = "Un-mot-de-passe-solide-42"
NOUVEAU_MOT_DE_PASSE = "Un-autre-mot-de-passe-solide-77"
REPONSE_LIEN_INVALIDE = {"detail": "Ce lien est invalide ou a expiré."}


@pytest.fixture
def client():
    # Le client de test ignore le CSRF par défaut : on le réactive comme en vrai.
    return Client(enforce_csrf_checks=True)


@pytest.fixture
def joueur():
    return User.objects.create_user(EMAIL, "Joueur", MOT_DE_PASSE)


def poster(client, chemin, donnees=None, avec_jeton=True):
    entetes = {}
    if avec_jeton:
        entetes["HTTP_X_CSRFTOKEN"] = client.get("/api/auth/csrf").json()["csrf_token"]
    return client.post(
        chemin, data=donnees or {}, content_type="application/json", **entetes
    )


def demander(client, email=EMAIL, **kw):
    return poster(client, "/api/auth/mot-de-passe-oublie", {"email": email}, **kw)


def reinitialiser(client, uid, jeton, nouveau=NOUVEAU_MOT_DE_PASSE, **kw):
    donnees = {"uid": uid, "jeton": jeton, "nouveau_password": nouveau}
    return poster(client, "/api/auth/mot-de-passe-reinitialiser", donnees, **kw)


def uid_et_jeton(joueur):
    requete = parse_qs(urlparse(lien_de_reinitialisation(joueur)).query)
    return requete["uid"][0], requete["jeton"][0]


def se_connecter(client, mot_de_passe, email=EMAIL):
    return poster(
        client, "/api/auth/connexion", {"email": email, "password": mot_de_passe}
    )


# --- Demande du lien ---


def test_demander_un_lien_envoie_un_e_mail(client, joueur):
    reponse = demander(client)
    assert reponse.status_code == 204
    assert len(mail.outbox) == 1
    message = mail.outbox[0]
    assert message.to == [EMAIL]
    assert message.subject == "Réinitialise ton mot de passe · Le Manoir Valcourt"
    assert "/reinitialisation-mot-de-passe?uid=" in message.body
    assert "<html" in message.alternatives[0][0]


def test_le_lien_de_l_e_mail_est_celui_du_compte(client, joueur):
    demander(client)
    lien = re.search(r"https?://\S+", mail.outbox[0].body).group(0)
    assert lien == lien_de_reinitialisation(joueur)


def test_l_adresse_est_normalisee(client, joueur):
    assert demander(client, email="  JOUEUR@Example.com ").status_code == 204
    assert len(mail.outbox) == 1


# Protège : on ne doit pas pouvoir savoir qui est inscrit en essayant des adresses.
def test_meme_reponse_pour_une_adresse_inconnue(client, joueur):
    connu = demander(client)
    inconnu = demander(client, email="inconnu@example.com")
    assert inconnu.status_code == connu.status_code == 204
    assert inconnu.content == connu.content
    assert len(mail.outbox) == 1


def test_un_compte_desactive_ne_recoit_rien(client, joueur):
    joueur.is_active = False
    joueur.save()
    assert demander(client).status_code == 204
    assert mail.outbox == []


def test_demande_sans_jeton_csrf_refusee(client, joueur):
    assert demander(client, avec_jeton=False).status_code == 403
    assert mail.outbox == []


def test_une_panne_d_envoi_ne_se_voit_pas(client, joueur, monkeypatch):
    def panne(*args, **kwargs):
        raise OSError("serveur d'e-mails injoignable")

    monkeypatch.setattr("accounts.reinitialisation.envoyer_courriel", panne)
    assert demander(client).status_code == 204
    assert envoyer_reinitialisation_sans_echec(joueur) is False


# Protège : on ne peut pas utiliser le site pour inonder la boîte e-mail de quelqu'un.
def test_les_demandes_sont_limitees(client, joueur):
    for _ in range(DEMANDES_REINITIALISATION_PAR_EMAIL.maximum):
        assert demander(client).status_code == 204
    reponse = demander(client)
    assert reponse.status_code == 429
    assert len(mail.outbox) == DEMANDES_REINITIALISATION_PAR_EMAIL.maximum


# --- Le lien ---


def test_le_lien_retrouve_son_joueur(joueur):
    uid, jeton = uid_et_jeton(joueur)
    assert utilisateur_du_lien(uid, jeton) == joueur


@pytest.mark.parametrize(
    ("uid", "jeton"),
    [("", ""), ("n-importe-quoi", "faux"), ("MQ", "abc-def"), ("MQ", "")],
)
def test_un_lien_faux_est_refuse(joueur, uid, jeton):
    assert utilisateur_du_lien(uid, jeton) is None


def test_un_lien_pour_un_compte_inexistant_est_refuse(joueur):
    uid, jeton = uid_et_jeton(joueur)
    joueur.delete()
    assert utilisateur_du_lien(uid, jeton) is None


def test_un_lien_expire_est_refuse(joueur, monkeypatch, settings):
    uid, jeton = uid_et_jeton(joueur)
    plus_tard = datetime.now() + timedelta(seconds=settings.PASSWORD_RESET_TIMEOUT + 60)
    monkeypatch.setattr(PasswordResetTokenGenerator, "_now", lambda self: plus_tard)
    assert utilisateur_du_lien(uid, jeton) is None


def test_le_lien_dure_une_heure(settings):
    assert settings.PASSWORD_RESET_TIMEOUT == 60 * 60


def test_un_lien_ne_marche_plus_apres_un_changement_d_adresse(joueur):
    uid, jeton = uid_et_jeton(joueur)
    joueur.email = "nouveau@example.com"
    joueur.save()
    assert utilisateur_du_lien(uid, jeton) is None


# --- Choix du nouveau mot de passe ---


def test_reinitialiser_le_mot_de_passe(client, joueur):
    uid, jeton = uid_et_jeton(joueur)
    reponse = reinitialiser(client, uid, jeton)
    assert reponse.status_code == 204
    joueur.refresh_from_db()
    assert joueur.check_password(NOUVEAU_MOT_DE_PASSE)
    assert not joueur.check_password(MOT_DE_PASSE)


def test_on_peut_se_connecter_avec_le_nouveau_mot_de_passe(client, joueur):
    reinitialiser(client, *uid_et_jeton(joueur))
    assert se_connecter(client, MOT_DE_PASSE).status_code == 401
    assert se_connecter(client, NOUVEAU_MOT_DE_PASSE).status_code == 200


# Protège : un lien ne sert qu'une fois, même s'il est encore dans le délai.
def test_le_lien_ne_marche_qu_une_fois(client, joueur):
    uid, jeton = uid_et_jeton(joueur)
    assert reinitialiser(client, uid, jeton).status_code == 204
    reponse = reinitialiser(
        client, uid, jeton, nouveau="Encore-un-autre-mot-de-passe-9"
    )
    assert reponse.status_code == 400
    assert reponse.json() == REPONSE_LIEN_INVALIDE
    joueur.refresh_from_db()
    assert joueur.check_password(NOUVEAU_MOT_DE_PASSE)


def test_un_mauvais_lien_ne_change_rien(client, joueur):
    uid, _ = uid_et_jeton(joueur)
    reponse = reinitialiser(client, uid, "faux-jeton")
    assert reponse.status_code == 400
    assert reponse.json() == REPONSE_LIEN_INVALIDE
    joueur.refresh_from_db()
    assert joueur.check_password(MOT_DE_PASSE)


# Protège : le lien d'un compte ne peut pas servir à changer le mot de passe d'un autre.
def test_un_lien_ne_marche_pas_pour_un_autre_compte(client, joueur):
    autre = User.objects.create_user("autre@example.com", "Autre", MOT_DE_PASSE)
    _, jeton = uid_et_jeton(joueur)
    uid_autre, _ = uid_et_jeton(autre)
    assert reinitialiser(client, uid_autre, jeton).status_code == 400
    autre.refresh_from_db()
    assert autre.check_password(MOT_DE_PASSE)


def test_nouveau_mot_de_passe_trop_courant(client, joueur):
    reponse = reinitialiser(client, *uid_et_jeton(joueur), nouveau="12345678")
    assert reponse.status_code == 422
    assert (
        "Ce mot de passe est trop courant."
        in reponse.json()["erreurs"]["nouveau_password"]
    )
    joueur.refresh_from_db()
    assert joueur.check_password(MOT_DE_PASSE)


# Protège : un mot de passe refusé ne « consomme » pas le lien, on peut réessayer.
def test_apres_un_mot_de_passe_refuse_le_lien_marche_encore(client, joueur):
    uid, jeton = uid_et_jeton(joueur)
    assert reinitialiser(client, uid, jeton, nouveau="12345678").status_code == 422
    assert reinitialiser(client, uid, jeton).status_code == 204


def test_nouveau_mot_de_passe_trop_long(client, joueur):
    reponse = reinitialiser(client, *uid_et_jeton(joueur), nouveau="a" * 129)
    assert reponse.status_code == 422
    assert reponse.json()["erreurs"]["nouveau_password"] == ["Ce champ est trop long."]


def test_champs_manquants(client):
    reponse = poster(client, "/api/auth/mot-de-passe-reinitialiser", {})
    assert reponse.status_code == 422
    assert set(reponse.json()["erreurs"]) == {"uid", "jeton", "nouveau_password"}


def test_reinitialisation_sans_jeton_csrf_refusee(client, joueur):
    reponse = reinitialiser(client, *uid_et_jeton(joueur), avec_jeton=False)
    assert reponse.status_code == 403
    joueur.refresh_from_db()
    assert joueur.check_password(MOT_DE_PASSE)


def test_le_lien_confirme_l_adresse_e_mail(client, joueur):
    assert joueur.email_verifie is False
    reinitialiser(client, *uid_et_jeton(joueur))
    joueur.refresh_from_db()
    assert joueur.email_verifie is True


# Protège : les anciennes sessions (un appareil piraté, par exemple) sont fermées.
def test_les_sessions_ouvertes_sont_fermees(client, joueur):
    autre = Client(enforce_csrf_checks=True)
    se_connecter(autre, MOT_DE_PASSE)
    assert autre.get("/api/auth/moi").status_code == 200
    # La connexion a changé « last_login » en base : on relit le joueur, comme le fait le serveur.
    joueur.refresh_from_db()
    reinitialiser(client, *uid_et_jeton(joueur))
    assert autre.get("/api/auth/moi").status_code == 401


# Protège : un joueur bloqué par des essais ratés peut se reconnecter après la réinitialisation.
def test_la_reinitialisation_leve_le_blocage_de_connexion(client, joueur):
    for _ in range(ECHECS_CONNEXION_PAR_EMAIL.maximum):
        se_connecter(client, "mauvais-mot-de-passe")
    assert se_connecter(client, MOT_DE_PASSE).status_code == 429
    reinitialiser(client, *uid_et_jeton(joueur))
    assert se_connecter(client, NOUVEAU_MOT_DE_PASSE).status_code == 200
