"""Envoi des e-mails du site : une version HTML soignée et une version texte de secours.

Chaque e-mail est un couple de gabarits dans `templates/accounts/courriels/` : `<nom>.html`
(tableaux et styles « en ligne », seule façon d'être lisible partout, Outlook compris) et
`<nom>.txt` (pour les clients sans HTML). Les deux partent dans le même message.
"""

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

NOM_DU_SITE = "Le Manoir Valcourt"


def envoyer_courriel(sujet, modele, contexte, destinataire):
    contexte = {
        "nom_du_site": NOM_DU_SITE,
        "url_du_site": settings.URL_DU_SITE,
        **contexte,
    }
    texte = render_to_string(f"accounts/courriels/{modele}.txt", contexte)
    html = render_to_string(f"accounts/courriels/{modele}.html", contexte)
    message = EmailMultiAlternatives(
        sujet, texte, settings.DEFAULT_FROM_EMAIL, [destinataire]
    )
    message.attach_alternative(html, "text/html")
    message.send()
