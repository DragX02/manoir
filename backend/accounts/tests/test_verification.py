import re
import time
from urllib.parse import parse_qs, unquote, urlparse

import pytest
from django.core import mail
from django.test import Client

from accounts.limites import ENVOIS_VERIFICATION_PAR_COMPTE
from accounts.models import User
from accounts.verification import (
    DUREE_DU_LIEN,
    creer_jeton,
    envoyer_verification_sans_echec,
    utilisateur_du_jeton,
)

pytestmark = pytest.mark.django_db

EMAIL = "joueur@example.com"
MOT_DE_PASSE = "Un-mot-de-passe-solide-42"


@pytest.fixture
def client():
    # Le client de test ignore le CSRF par défaut : on le réactive comme en vrai.
    return Client(enforce_csrf_checks=True)


@pytest.fixture
def joueur():
    return User.objects.create_user(EMAIL, "Joueur", MOT_DE_PASSE)


def poster(client, chemin, donnees=None):
    jeton = client.get("/api/auth/csrf").json()["csrf_token"]
    return client.post(
        chemin,
        data=donnees or {},
        content_type="application/json",
        HTTP_X_CSRFTOKEN=jeton,
    )


def se_connecter(client):
    poster(client, "/api/auth/connexion", {"email": EMAIL, "password": MOT_DE_PASSE})


def confirmer(client, jeton):
    return poster(client, "/api/auth/verification/confirmer", {"jeton": jeton})


def renvoyer(client):
    return poster(client, "/api/auth/verification/envoyer")


def jeton_du_dernier_mail():
    corps = mail.outbox[-1].body
    lien = re.search(r"https?://\S+", corps).group(0)
    return unquote(parse_qs(urlparse(lien).query)["jeton"][0])


# --- Jeton ---


def test_un_jeton_valide_retrouve_son_joueur(joueur):
    assert utilisateur_du_jeton(creer_jeton(joueur)) == joueur


@pytest.mark.parametrize("jeton", ["", "n-importe-quoi", "a:b:c"])
def test_un_jeton_faux_est_refuse(jeton):
    assert utilisateur_du_jeton(jeton) is None


def test_un_jeton_modifie_est_refuse(joueur):
    jeton = creer_jeton(joueur)
    assert utilisateur_du_jeton(jeton[:-1] + ("A" if jeton[-1] != "A" else "B")) is None


def test_un_jeton_expire_est_refuse(joueur, monkeypatch):
    jeton = creer_jeton(joueur)
    plus_tard = time.time() + DUREE_DU_LIEN + 60
    monkeypatch.setattr("django.core.signing.time.time", lambda: plus_tard)
    assert utilisateur_du_jeton(jeton) is None


# Protège : si le joueur a changé d'adresse, l'ancien lien ne valide pas la nouvelle.
def test_un_jeton_ne_vaut_plus_apres_un_changement_d_email(joueur):
    jeton = creer_jeton(joueur)
    joueur.email = "nouveau@example.com"
    joueur.save()
    assert utilisateur_du_jeton(jeton) is None


def test_un_jeton_d_un_compte_desactive_est_refuse(joueur):
    jeton = creer_jeton(joueur)
    joueur.is_active = False
    joueur.save()
    assert utilisateur_du_jeton(jeton) is None


# --- E-mail envoyé à l'inscription ---


def inscrire(client, email="nouveau@example.com"):
    return poster(
        client,
        "/api/auth/inscription",
        {"email": email, "pseudo": "Nouveau", "password": MOT_DE_PASSE},
    )


def test_l_inscription_envoie_le_lien_de_verification(client):
    reponse = inscrire(client)
    assert reponse.status_code == 201
    assert reponse.json()["email_verifie"] is False
    assert len(mail.outbox) == 1
    message = mail.outbox[0]
    assert message.to == ["nouveau@example.com"]
    assert "Confirme ton adresse e-mail" in message.subject
    assert "/verification-email?jeton=" in message.body


def test_le_lien_de_l_e_mail_valide_le_compte(client):
    inscrire(client)
    reponse = confirmer(Client(enforce_csrf_checks=True), jeton_du_dernier_mail())
    assert reponse.status_code == 200
    assert User.objects.get(email="nouveau@example.com").email_verifie is True


# Protège : une panne du service d'e-mails ne doit pas empêcher de s'inscrire.
def test_l_inscription_reussit_meme_si_l_envoi_echoue(client, monkeypatch):
    def panne(*args, **kwargs):
        raise OSError("serveur d'e-mails injoignable")

    monkeypatch.setattr("accounts.verification.envoyer_courriel", panne)
    reponse = inscrire(client)
    assert reponse.status_code == 201
    assert User.objects.filter(email="nouveau@example.com").exists()


def test_envoi_sans_echec_dit_si_l_envoi_a_marche(joueur, monkeypatch):
    assert envoyer_verification_sans_echec(joueur) is True
    monkeypatch.setattr(
        "accounts.verification.envoyer_courriel",
        lambda *a, **k: (_ for _ in ()).throw(OSError()),
    )
    assert envoyer_verification_sans_echec(joueur) is False


# --- Confirmation ---


def test_confirmation_avec_un_mauvais_jeton(client, joueur):
    reponse = confirmer(client, "faux-jeton")
    assert reponse.status_code == 400
    assert reponse.json() == {"detail": "Ce lien est invalide ou a expiré."}
    joueur.refresh_from_db()
    assert joueur.email_verifie is False


def test_confirmation_sans_jeton_csrf_refusee(client, joueur):
    reponse = client.post(
        "/api/auth/verification/confirmer",
        data={"jeton": creer_jeton(joueur)},
        content_type="application/json",
    )
    assert reponse.status_code == 403
    joueur.refresh_from_db()
    assert joueur.email_verifie is False


def test_cliquer_deux_fois_sur_le_lien_ne_pose_pas_de_probleme(client, joueur):
    jeton = creer_jeton(joueur)
    assert confirmer(client, jeton).status_code == 200
    assert confirmer(client, jeton).status_code == 200


def test_la_confirmation_ne_connecte_personne(client, joueur):
    confirmer(client, creer_jeton(joueur))
    assert "_auth_user_id" not in client.session


def test_confirmation_jeton_trop_long(client):
    assert confirmer(client, "a" * 501).status_code == 422


# --- Renvoi du lien ---


def test_renvoyer_le_lien(client, joueur):
    se_connecter(client)
    reponse = renvoyer(client)
    assert reponse.status_code == 204
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == [EMAIL]


def test_renvoyer_le_lien_demande_d_etre_connecte(client, joueur):
    reponse = renvoyer(client)
    assert reponse.status_code == 401
    assert mail.outbox == []


def test_renvoyer_le_lien_sans_jeton_csrf_refuse(client, joueur):
    se_connecter(client)
    reponse = client.post("/api/auth/verification/envoyer")
    assert reponse.status_code == 403
    assert mail.outbox == []


def test_rien_n_est_envoye_si_le_compte_est_deja_verifie(client, joueur):
    joueur.email_verifie = True
    joueur.save()
    se_connecter(client)
    assert renvoyer(client).status_code == 204
    assert mail.outbox == []


# Protège : on ne peut pas utiliser le site pour inonder une boîte e-mail.
def test_le_renvoi_est_limite(client, joueur):
    se_connecter(client)
    for _ in range(ENVOIS_VERIFICATION_PAR_COMPTE.maximum):
        assert renvoyer(client).status_code == 204
    reponse = renvoyer(client)
    assert reponse.status_code == 429
    assert len(mail.outbox) == ENVOIS_VERIFICATION_PAR_COMPTE.maximum


# --- Données du compte ---


def test_le_compte_connecte_indique_si_l_email_est_verifie(client, joueur):
    se_connecter(client)
    assert client.get("/api/auth/moi").json()["email_verifie"] is False
    joueur.email_verifie = True
    joueur.save()
    assert client.get("/api/auth/moi").json()["email_verifie"] is True


def test_un_superutilisateur_cree_en_ligne_de_commande_est_verifie():
    admin = User.objects.create_superuser("admin@example.com", "Admin", MOT_DE_PASSE)
    assert admin.email_verifie is True


# Protège : en local, le lien est affiché lisiblement (l'e-mail de la console est encodé).
def test_en_mode_debogage_le_lien_est_ecrit_dans_les_logs(joueur, settings, caplog):
    settings.DEBUG = True
    envoyer_verification_sans_echec(joueur)
    assert "/verification-email?jeton=" in caplog.text


def test_hors_mode_debogage_le_lien_n_est_pas_ecrit_dans_les_logs(
    joueur, settings, caplog
):
    settings.DEBUG = False
    envoyer_verification_sans_echec(joueur)
    assert "jeton=" not in caplog.text
