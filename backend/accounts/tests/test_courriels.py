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
    html = html_du_message(message)
    assert len(re.findall(rf'<a [^>]*href="{re.escape(lien)}"', html)) == 2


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
    # Les images sont jointes au message (cid:), jamais chargées depuis un site distant.
    assert not re.search(r'<img[^>]+src="https?:', html)
    assert "background-color:#a81c2c" in html


def test_l_apercu_de_la_liste_des_e_mails_est_renseigne(joueur):
    envoyer_verification(joueur)
    assert "confirme ton adresse e-mail" in html_du_message(mail.outbox[0]).lower()


# Protège : le bouton s'affiche en plein dans Outlook (qui ignore le remplissage d'un lien) :
# Outlook reçoit un rectangle VML cliquable, les autres clients un bouton HTML classique.
def test_le_bouton_a_une_version_pour_outlook_et_une_pour_les_autres(joueur):
    envoyer_verification(joueur)
    html = html_du_message(mail.outbox[0])
    lien = lien_de_verification(joueur)
    assert "<!--[if mso]>" in html
    rectangle = re.search(r"<v:roundrect[^>]*>", html).group(0)
    assert f'href="{lien}"' in rectangle
    assert 'fillcolor="#a81c2c"' in rectangle
    assert "<!--[if !mso]><!-- -->" in html


# Protège : aucune « ligne vide » de hauteur fixe (un petit rectangle apparaissait dans Outlook).
# Les espaces entre les blocs sont des marges internes (padding), pas des cellules vides.
@pytest.mark.parametrize(
    "modele", ["verification", "reinitialisation", "avis_changement_email"]
)
def test_pas_de_cellule_vide_de_hauteur_fixe(joueur, modele):
    envoyer_courriel(
        "Sujet",
        modele,
        {
            "pseudo": "Joueur",
            "lien": "https://exemple.test/x",
            "nouvelle_adresse": "a@b.fr",
        },
        "a@b.fr",
    )
    html = html_du_message(mail.outbox[0])
    assert not re.search(r"<td[^>]*height:\d+px[^>]*>\s*&nbsp;\s*</td>", html)


# Protège : la note du bas est centrée entre son filet et le pied de page (même espace des deux côtés).
@pytest.mark.parametrize(
    "modele", ["verification", "reinitialisation", "avis_changement_email"]
)
def test_la_note_est_centree_verticalement(joueur, modele):
    envoyer_courriel(
        "Sujet",
        modele,
        {
            "pseudo": "Joueur",
            "lien": "https://exemple.test/x",
            "nouvelle_adresse": "a@b.fr",
        },
        "a@b.fr",
    )
    html = html_du_message(mail.outbox[0])
    # Les deux cellules de la note (icône et texte) ont 22 px en haut ET en bas.
    assert html.count("border-top:1px solid #ebe3d8;padding:22px 0;") == 2
    # La carte n'ajoute pas d'espace sous la note, sinon il s'ajouterait aux 22 px du bas.
    assert 'class="carte"' in html
    assert re.search(r'class="carte"[^>]*padding:40px 44px 0;', html)


# Protège : le logo et le nom sont dans deux lignes séparées, centrés (et non côte à côte).
def test_le_logo_est_au_dessus_du_nom_et_centre(joueur):
    envoyer_verification(joueur)
    html = html_du_message(mail.outbox[0])
    entete = html[html.index('class="entete"') : html.index("Carte du message")]
    assert entete.count("<tr>") == 2
    assert entete.index("cid:emblem") < entete.index("Le Manoir Valcourt")
    assert entete.count('align="center"') >= 3


# Protège : l'emblème est joint au message et relié au HTML, sinon l'image s'afficherait cassée.
def test_l_embleme_est_joint_et_relie_au_html(joueur):
    envoyer_verification(joueur)
    message = mail.outbox[0]
    assert 'src="cid:emblem"' in html_du_message(message)
    structure = message.message()
    images = [p for p in structure.walk() if p["Content-ID"] == "<emblem>"]
    assert len(images) == 1
    assert images[0].get_content_type() == "image/png"
    assert images[0].get_content_disposition() == "inline"
    assert images[0].get_payload(decode=True).startswith(b"\x89PNG")
    # Le HTML et l'image sont dans le même bloc « related » : c'est ce qui les associe.
    reliees = [
        p for p in structure.walk() if p.get_content_type() == "multipart/related"
    ]
    assert len(reliees) == 1
    assert {p.get_content_type() for p in reliees[0].iter_parts()} == {
        "text/html",
        "image/png",
    }


# Protège : chaque e-mail ne joint que les images qu'il affiche.
def test_chaque_e_mail_ne_joint_que_ses_images(joueur):
    envoyer_verification(joueur)
    prevenir_ancienne_adresse(joueur, "ancien@example.com")

    def images_jointes(message):
        return {
            p["Content-ID"]
            for p in message.message().walk()
            if p.get_content_type() == "image/png"
        }

    assert images_jointes(mail.outbox[0]) == {"<emblem>", "<horloge>"}
    assert images_jointes(mail.outbox[1]) == {"<emblem>", "<bouclier>"}


# Protège : chaque « cid: » du HTML a bien son image jointe, sinon l'image s'affiche cassée.
@pytest.mark.parametrize(
    "modele", ["verification", "reinitialisation", "avis_changement_email"]
)
def test_toutes_les_images_du_html_sont_jointes(joueur, modele):
    envoyer_courriel(
        "Sujet",
        modele,
        {
            "pseudo": "Joueur",
            "lien": "https://exemple.test/x",
            "nouvelle_adresse": "a@b.fr",
        },
        "a@b.fr",
    )
    message = mail.outbox[0]
    utilisees = set(re.findall(r'src="cid:([a-z]+)"', html_du_message(message)))
    jointes = {
        p["Content-ID"].strip("<>")
        for p in message.message().walk()
        if p.get_content_type() == "image/png"
    }
    assert utilisees == jointes
    assert "emblem" in utilisees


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
