"""Envoi des e-mails du site : une version HTML soignée et une version texte de secours.

Chaque e-mail est un couple de gabarits dans `templates/accounts/courriels/` : `<nom>.html`
(tableaux et styles « en ligne », seule façon d'être lisible partout, Outlook compris) et
`<nom>.txt` (pour les clients sans HTML). Les deux partent dans le même message.
"""

from pathlib import Path

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

NOM_DU_SITE = "Le Manoir Valcourt"

# Images jointes au message et affichées dans le HTML par `<img src="cid:nom">`. Jointes plutôt
# qu'hébergées : elles s'affichent sans que le site soit public, et sans que le client de
# messagerie les bloque comme « images distantes ».
DOSSIER_IMAGES = Path(__file__).parent / "courriels_images"
IMAGES = {
    "emblem": DOSSIER_IMAGES / "emblem.png",
    "horloge": DOSSIER_IMAGES / "horloge.png",
    "bouclier": DOSSIER_IMAGES / "bouclier.png",
}


class Courriel(EmailMultiAlternatives):
    """Un e-mail dont les images sont intégrées à la partie HTML (« multipart/related »)."""

    def _add_bodies(self, msg):
        msg = super()._add_bodies(msg)
        for partie in msg.iter_parts():
            if partie.get_content_type() != "text/html":
                continue
            html = partie.get_content()
            for identifiant, chemin in IMAGES.items():
                # Seulement les images que ce message utilise vraiment.
                if f"cid:{identifiant}" not in html:
                    continue
                partie.add_related(
                    chemin.read_bytes(),
                    "image",
                    "png",
                    cid=f"<{identifiant}>",
                    filename=chemin.name,
                    disposition="inline",
                )
        return msg


def envoyer_courriel(sujet, modele, contexte, destinataire):
    contexte = {
        "nom_du_site": NOM_DU_SITE,
        "url_du_site": settings.URL_DU_SITE,
        **contexte,
    }
    texte = render_to_string(f"accounts/courriels/{modele}.txt", contexte)
    html = render_to_string(f"accounts/courriels/{modele}.html", contexte)
    message = Courriel(sujet, texte, settings.DEFAULT_FROM_EMAIL, [destinataire])
    message.attach_alternative(html, "text/html")
    message.send()
