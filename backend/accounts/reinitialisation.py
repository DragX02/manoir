"""Mot de passe oublié : un lien envoyé par e-mail, valable une heure et utilisable une seule fois.

On s'appuie sur le générateur de jetons de Django : le jeton dépend de l'ancien mot de passe du
joueur, donc dès que le mot de passe change, le lien ne marche plus.
"""

import logging

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from .courriels import envoyer_courriel
from .models import User

logger = logging.getLogger(__name__)


def lien_de_reinitialisation(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    jeton = default_token_generator.make_token(user)
    return (
        f"{settings.URL_DU_SITE}/reinitialisation-mot-de-passe?uid={uid}&jeton={jeton}"
    )


def utilisateur_du_lien(uid, jeton):
    """Le joueur à qui appartient ce lien, ou None s'il est faux, expiré ou déjà utilisé."""
    try:
        pk = urlsafe_base64_decode(uid).decode()
        user = User.objects.filter(pk=pk, is_active=True).first()
    except (ValueError, UnicodeDecodeError):
        return None
    if user is None or not default_token_generator.check_token(user, jeton):
        return None
    return user


def envoyer_reinitialisation(user):
    lien = lien_de_reinitialisation(user)
    if settings.DEBUG:
        # En local l'e-mail s'affiche encodé dans la console : on y met aussi le lien lisible.
        logger.warning("Lien de réinitialisation de %s : %s", user.email, lien)
    envoyer_courriel(
        "Réinitialise ton mot de passe · Le Manoir Valcourt",
        "reinitialisation",
        {"pseudo": user.pseudo, "lien": lien},
        user.email,
    )


def envoyer_reinitialisation_sans_echec(user):
    """Comme `envoyer_reinitialisation`, mais une panne d'envoi ne se voit pas côté visiteur."""
    try:
        envoyer_reinitialisation(user)
    except Exception:
        logger.exception(
            "Envoi de l'e-mail de réinitialisation impossible pour %s", user.pk
        )
        return False
    return True
