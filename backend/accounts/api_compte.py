"""Gestion du compte par le joueur connecté : pseudo, e-mail, mot de passe, suppression."""

from django.contrib.auth import logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from ninja import Router, Schema, Status
from pydantic import Field

from config.erreurs import ErreurValidationSchema, corps_422
from game.api_donjon import oublier_personnages

from .api import (
    TROP_DE_TENTATIVES,
    ErreurSchema,
    UtilisateurSchema,
    exiger_csrf,
)
from .limites import ECHECS_CONNEXION_PAR_EMAIL, ECHECS_CONNEXION_PAR_IP, adresse_ip
from .models import User
from .verification import envoyer_verification_sans_echec, prevenir_ancienne_adresse

router = Router(tags=["compte"])

NON_CONNECTE = {"detail": "Non connecté."}
MOT_DE_PASSE_INCORRECT = {"password": ["Mot de passe incorrect."]}


class PseudoSchema(Schema):
    pseudo: str


class EmailSchema(Schema):
    email: str
    password: str = Field(max_length=128)


class MotDePasseSchema(Schema):
    password_actuel: str = Field(max_length=128)
    nouveau_password: str = Field(max_length=128)


class SuppressionSchema(Schema):
    password: str = Field(max_length=128)


def joueur_connecte(request):
    """Le joueur connecté, relu en base (pour ne pas modifier l'objet de la requête), ou None."""
    if not request.user.is_authenticated:
        return None
    return User.objects.get(pk=request.user.pk)


def erreurs_du_champ(user, champ):
    """Règles du modèle pour un seul champ (`pseudo` ou `email`)."""
    autres = [f.name for f in User._meta.fields if f.name != champ]
    try:
        user.full_clean(exclude=autres, validate_constraints=False)
    except DjangoValidationError as exc:
        return exc.message_dict
    return {}


def verifier_mot_de_passe(request, user, mot_de_passe):
    """Vrai si le mot de passe est bon, faux sinon, None si trop d'essais ratés.

    Les échecs comptent dans les mêmes limites que la connexion : quelqu'un qui a volé une session
    ne doit pas pouvoir deviner le mot de passe ici.
    """
    ip = adresse_ip(request)
    if ECHECS_CONNEXION_PAR_IP.atteinte(ip) or ECHECS_CONNEXION_PAR_EMAIL.atteinte(
        user.email
    ):
        return None
    if user.check_password(mot_de_passe):
        return True
    ECHECS_CONNEXION_PAR_IP.compter(ip)
    ECHECS_CONNEXION_PAR_EMAIL.compter(user.email)
    return False


@router.post(
    "/pseudo",
    auth=exiger_csrf,
    response={200: UtilisateurSchema, 401: ErreurSchema, 422: ErreurValidationSchema},
)
def changer_pseudo(request, donnees: PseudoSchema):
    user = joueur_connecte(request)
    if user is None:
        return Status(401, NON_CONNECTE)

    user.pseudo = donnees.pseudo.strip()
    erreurs = erreurs_du_champ(user, "pseudo")
    # Le pseudo est unique sans tenir compte de la casse, sauf face à soi-même (léa -> Léa).
    autres = User.objects.filter(pseudo__iexact=user.pseudo).exclude(pk=user.pk)
    if "pseudo" not in erreurs and autres.exists():
        erreurs["pseudo"] = ["Ce pseudo est déjà utilisé."]
    if erreurs:
        return Status(422, corps_422(erreurs))

    user.save(update_fields=["pseudo"])
    return user


@router.post(
    "/email",
    auth=exiger_csrf,
    response={
        200: UtilisateurSchema,
        401: ErreurSchema,
        422: ErreurValidationSchema,
        429: ErreurSchema,
    },
)
def changer_email(request, donnees: EmailSchema):
    user = joueur_connecte(request)
    if user is None:
        return Status(401, NON_CONNECTE)

    mot_de_passe_bon = verifier_mot_de_passe(request, user, donnees.password)
    if mot_de_passe_bon is None:
        return Status(429, TROP_DE_TENTATIVES)
    if not mot_de_passe_bon:
        return Status(422, corps_422(MOT_DE_PASSE_INCORRECT))

    ancienne_adresse = user.email
    nouvelle_adresse = donnees.email.strip().lower()
    if nouvelle_adresse == ancienne_adresse:
        return Status(422, corps_422({"email": ["C'est déjà ton adresse e-mail."]}))

    user.email = nouvelle_adresse
    erreurs = erreurs_du_champ(user, "email")
    if erreurs:
        return Status(422, corps_422(erreurs))

    # La nouvelle adresse doit être confirmée : le joueur reçoit un lien, l'ancienne adresse un avis.
    user.email_verifie = False
    user.save(update_fields=["email", "email_verifie"])
    envoyer_verification_sans_echec(user)
    prevenir_ancienne_adresse(user, ancienne_adresse)
    return user


@router.post(
    "/mot-de-passe",
    auth=exiger_csrf,
    response={
        204: None,
        401: ErreurSchema,
        422: ErreurValidationSchema,
        429: ErreurSchema,
    },
)
def changer_mot_de_passe(request, donnees: MotDePasseSchema):
    user = joueur_connecte(request)
    if user is None:
        return Status(401, NON_CONNECTE)

    mot_de_passe_bon = verifier_mot_de_passe(request, user, donnees.password_actuel)
    if mot_de_passe_bon is None:
        return Status(429, TROP_DE_TENTATIVES)
    if not mot_de_passe_bon:
        return Status(422, corps_422({"password_actuel": ["Mot de passe incorrect."]}))

    try:
        validate_password(donnees.nouveau_password, user)
    except DjangoValidationError as exc:
        return Status(422, corps_422({"nouveau_password": exc.messages}))

    user.set_password(donnees.nouveau_password)
    user.save(update_fields=["password"])
    # Django déconnecte toutes les sessions quand le mot de passe change : on garde celle-ci.
    update_session_auth_hash(request, user)
    return Status(204, None)


@router.post(
    "/suppression",
    auth=exiger_csrf,
    response={
        204: None,
        401: ErreurSchema,
        422: ErreurValidationSchema,
        429: ErreurSchema,
    },
)
def supprimer_compte(request, donnees: SuppressionSchema):
    user = joueur_connecte(request)
    if user is None:
        return Status(401, NON_CONNECTE)

    mot_de_passe_bon = verifier_mot_de_passe(request, user, donnees.password)
    if mot_de_passe_bon is None:
        return Status(429, TROP_DE_TENTATIVES)
    if not mot_de_passe_bon:
        return Status(422, corps_422(MOT_DE_PASSE_INCORRECT))

    logout(request)
    user.themes.update(idee="")
    oublier_personnages(user.personnages.values_list("cle_agents", flat=True))
    user.delete()
    return Status(204, None)
