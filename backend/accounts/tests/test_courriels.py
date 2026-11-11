import re

import pytest
from django.core import mail

from accounts.courriels import envoyer_courriel
from accounts.models import User
from accounts.verification import (
    envoyer_verification,
    lien_de_verification,
    prevenir_ancienne_adresse,
)

pytestmark = pytest.mark.django_db


@pytest.fixture
def joueur():
    return User.objects.create_user(
        "joueur@example.com", "Joueur", "Un-mot-de-passe-solide-42"
    )


def html_du_message(message):
    alternatives = [
        contenu
        for contenu, type_mime in message.alternatives
        if type_mime == "text/html"
    ]
    assert len(alternatives) == 1
    return alternatives[0]


# --- E-mail de vérification ---


def test_l_e_mail_de_verification_a_une_version_html_et_une_version_texte(joueur):
    envoyer_verification(joueur)
    message = mail.outbox[0]
    assert message.subject == "Confirme ton adresse e-mail · Le Manoir Valcourt"
    assert message.to == ["joueur@example.com"]
    assert "Joueur" in message.body
    assert "<html" in html_du_message(message)


# Protège : le lien est dans les deux versions, c'est ce qui permet de valider le compte.
def test_le_lien_est_dans_le_texte_et_dans_le_html(joueur):
    envoyer_verification(joueur)
    message = mail.outbox[0]
    lien = lien_de_verification(joueur)
    assert lien in message.body
    # Dans le HTML : une fois sur le bouton, une fois en toutes lettres (si le bouton ne marche pas).
    assert html_du_message(message).count(f'href="{lien}"') == 2


# Protège : la version texte n'affiche pas de balises, sinon elle est illisible.
def test_la_version_texte_ne_contient_pas_de_html(joueur):
    envoyer_verification(joueur)
    assert not re.search(r"<[a-z/!][^>]*>", mail.outbox[0].body)


# Protège : un pseudo ne peut pas injecter du HTML dans l'e-mail.
def test_le_html_echappe_les_donnees_du_joueur(joueur):
    joueur.pseudo = '<script>alert("x")</script>'
    envoyer_verification(joueur)
    html = html_du_message(mail.outbox[0])
    assert "<script>" not in html
    assert "&lt;script&gt;" in html


# Protège : les points de compatibilité des clients d'e-mail (Outlook, Gmail…).
def test_le_html_est_compatible_avec_les_clients_d_e_mail(joueur):
    envoyer_verification(joueur)
    html = html_du_message(mail.outbox[0])
    assert 'lang="fr"' in html
    assert 'name="viewport"' in html
    # Mise en page en tableaux : les moteurs d'Outlook ignorent flexbox et grid.
    assert 'role="presentation"' in html
    # Pas de feuille de style ni d'image externe : certains clients les bloquent.
    assert "<link" not in html
    assert "<img" not in html
    assert "background-color:#a81c2c" in html


def test_l_apercu_de_la_liste_des_e_mails_est_renseigne(joueur):
    envoyer_verification(joueur)
    assert "confirme ton adresse e-mail" in html_du_message(mail.outbox[0]).lower()


# --- Avis de changement d'adresse ---


def test_l_avis_de_changement_d_adresse(joueur):
    joueur.email = "nouveau@example.com"
    prevenir_ancienne_adresse(joueur, "ancien@example.com")
    message = mail.outbox[0]
    assert message.to == ["ancien@example.com"]
    assert "nouveau@example.com" in message.body
    assert "nouveau@example.com" in html_du_message(message)


# --- Envoi générique ---


def test_envoyer_courriel_utilise_l_expediteur_configure(joueur, settings):
    settings.DEFAULT_FROM_EMAIL = "noreply@olbrechts.cloud"
    envoyer_courriel(
        "Sujet",
        "verification",
        {"pseudo": "Joueur", "lien": "https://exemple.test/x"},
        "a@b.fr",
    )
    assert mail.outbox[0].from_email == "noreply@olbrechts.cloud"
