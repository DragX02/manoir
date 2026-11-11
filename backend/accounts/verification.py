"""Vérification de l'adresse e-mail : un lien signé, envoyé à l'inscription.

Le lien contient un jeton signé (pas stocké en base) avec l'id et l'e-mail du joueur. Il expire
au bout de 24 h, et il ne marche plus si le joueur a changé d'adresse entre-temps.
"""

import logging
from urllib.parse import quote

from django.conf import settings
from django.core import signing
from django.core.mail import send_mail

from .models import User

logger = logging.getLogger(__name__)

SEL = "accounts.verification-email"
DUREE_DU_LIEN = 24 * 60 * 60  # en secondes


def creer_jeton(user):
    return signing.dumps({"id": user.pk, "email": user.email}, salt=SEL)


def utilisateur_du_jeton(jeton):
    """Le joueur à qui appartient ce jeton, ou None s'il est faux, expiré ou périmé."""
    try:
        donnees = signing.loads(jeton, salt=SEL, max_age=DUREE_DU_LIEN)
    except signing.BadSignature:  # inclut SignatureExpired
        return None
    if not isinstance(donnees, dict):
        return None
    return User.objects.filter(
        pk=donnees.get("id"), email=donnees.get("email"), is_active=True
    ).first()


def lien_de_verification(user):
    return f"{settings.URL_DU_SITE}/verification-email?jeton={quote(creer_jeton(user))}"


def envoyer_verification(user):
    lien = lien_de_verification(user)
    if settings.DEBUG:
        # En local l'e-mail s'affiche encodé dans la console : on y met aussi le lien lisible.
        logger.warning("Lien de vérification de %s : %s", user.email, lien)
    send_mail(
        "Confirme ton adresse e-mail · Le Manoir Valcourt",
        (
            f"Bonjour {user.pseudo},\n\n"
            f"Pour activer ton compte, confirme ton adresse e-mail :\n{lien}\n\n"
            "Ce lien est valable 24 heures.\n"
            "Si tu n'es pas à l'origine de cette inscription, ignore simplement ce message.\n"
        ),
        settings.DEFAULT_FROM_EMAIL,
        [user.email],
    )


def envoyer_verification_sans_echec(user):
    """Comme `envoyer_verification`, mais une panne d'envoi n'empêche pas l'inscription."""
    try:
        envoyer_verification(user)
    except Exception:
        # Le joueur pourra demander un nouvel envoi depuis son tableau de bord.
        logger.exception(
            "Envoi de l'e-mail de vérification impossible pour l'utilisateur %s",
            user.pk,
        )
        return False
    return True


def prevenir_ancienne_adresse(user, ancienne_adresse):
    """Avertit l'ancienne adresse d'un changement d'e-mail (au cas où le compte serait piraté)."""
    try:
        send_mail(
            "Ton adresse e-mail a changé · Le Manoir Valcourt",
            (
                f"Bonjour {user.pseudo},\n\n"
                f"L'adresse e-mail de ton compte est maintenant {user.email}.\n"
                "Si ce n'est pas toi, change vite ton mot de passe et contacte-nous.\n"
            ),
            settings.DEFAULT_FROM_EMAIL,
            [ancienne_adresse],
        )
    except Exception:
        logger.exception(
            "Avis de changement d'e-mail impossible pour l'utilisateur %s", user.pk
        )
