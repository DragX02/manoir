"""Mot de passe oublié : demande du lien, puis choix d'un nouveau mot de passe."""

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from ninja import Router, Schema, Status
from pydantic import Field

from config.erreurs import ErreurValidationSchema, corps_422

from .api import TROP_DE_TENTATIVES, ErreurSchema, exiger_csrf
from .limites import (
    DEMANDES_REINITIALISATION_PAR_EMAIL,
    DEMANDES_REINITIALISATION_PAR_IP,
    ECHECS_CONNEXION_PAR_EMAIL,
    adresse_ip,
)
from .models import User
from .reinitialisation import envoyer_reinitialisation_sans_echec, utilisateur_du_lien

router = Router(tags=["auth"])


class DemandeSchema(Schema):
    email: str = Field(max_length=254)


class ReinitialisationSchema(Schema):
    uid: str = Field(max_length=100)
    jeton: str = Field(max_length=100)
    nouveau_password: str = Field(max_length=128)


@router.post(
    "/mot-de-passe-oublie",
    auth=exiger_csrf,
    response={204: None, 429: ErreurSchema},
)
def mot_de_passe_oublie(request, donnees: DemandeSchema):
    """Envoie un lien de réinitialisation si le compte existe.

    La réponse est la même que le compte existe ou non : on ne révèle pas qui est inscrit.
    """
    ip = adresse_ip(request)
    email = donnees.email.strip().lower()
    if DEMANDES_REINITIALISATION_PAR_IP.atteinte(
        ip
    ) or DEMANDES_REINITIALISATION_PAR_EMAIL.atteinte(email):
        return Status(429, TROP_DE_TENTATIVES)
    DEMANDES_REINITIALISATION_PAR_IP.compter(ip)
    DEMANDES_REINITIALISATION_PAR_EMAIL.compter(email)

    user = User.objects.filter(email=email, is_active=True).first()
    if user is not None:
        envoyer_reinitialisation_sans_echec(user)
    return Status(204, None)


@router.post(
    "/mot-de-passe-reinitialiser",
    auth=exiger_csrf,
    response={204: None, 400: ErreurSchema, 422: ErreurValidationSchema},
)
def reinitialiser_mot_de_passe(request, donnees: ReinitialisationSchema):
    user = utilisateur_du_lien(donnees.uid, donnees.jeton)
    if user is None:
        return Status(400, {"detail": "Ce lien est invalide ou a expiré."})

    try:
        validate_password(donnees.nouveau_password, user)
    except DjangoValidationError as exc:
        return Status(422, corps_422({"nouveau_password": exc.messages}))

    user.set_password(donnees.nouveau_password)
    # Le lien est arrivé dans la boîte du joueur : cela prouve que l'adresse est bien la sienne.
    user.email_verifie = True
    user.save(update_fields=["password", "email_verifie"])
    # Après avoir perdu son mot de passe, le joueur ne doit pas rester bloqué par les essais ratés.
    ECHECS_CONNEXION_PAR_EMAIL.oublier(user.email)
    return Status(204, None)
