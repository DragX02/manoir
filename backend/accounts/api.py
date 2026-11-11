from datetime import datetime

from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.middleware.csrf import get_token
from ninja import Router, Schema, Status
from ninja.errors import HttpError
from ninja.security.base import AuthBase
from ninja.utils import check_csrf
from pydantic import Field

from config.erreurs import ErreurValidationSchema, corps_422

from .limites import (
    ECHECS_CONNEXION_PAR_EMAIL,
    ECHECS_CONNEXION_PAR_IP,
    ENVOIS_VERIFICATION_PAR_COMPTE,
    ENVOIS_VERIFICATION_PAR_IP,
    INSCRIPTIONS_PAR_IP,
    adresse_ip,
)
from .models import User
from .verification import envoyer_verification_sans_echec, utilisateur_du_jeton

router = Router(tags=["auth"])

TROP_DE_TENTATIVES = {"detail": "Trop de tentatives. Réessaie dans quelques minutes."}


class ExigerCsrf(AuthBase):
    """Refuse (403) toute requête sans jeton CSRF valide, qu'un utilisateur soit connecté ou non.

    django-ninja ne vérifie le CSRF que pour les routes protégées par une session. Or
    l'inscription et la connexion sont publiques : sans cette vérification, n'importe quel
    site pourrait forcer le navigateur d'un visiteur à les appeler.
    """

    openapi_type = "apiKey"
    openapi_in = "header"
    openapi_name = "X-CSRFToken"

    def __call__(self, request):
        if check_csrf(request):
            raise HttpError(403, "Jeton CSRF manquant ou invalide.")
        return True


exiger_csrf = ExigerCsrf()


class CsrfSchema(Schema):
    csrf_token: str


class InscriptionSchema(Schema):
    email: str
    pseudo: str
    # Plafond : évite qu'on nous fasse hacher un mot de passe de plusieurs mégaoctets.
    password: str = Field(max_length=128)


class ConnexionSchema(Schema):
    email: str
    # Même plafond qu'à l'inscription : pas de hachage de mots de passe démesurés.
    password: str = Field(max_length=128)


class JetonSchema(Schema):
    jeton: str = Field(max_length=500)


class ErreurSchema(Schema):
    detail: str


class UtilisateurSchema(Schema):
    id: int
    email: str
    pseudo: str
    est_admin: bool
    email_verifie: bool
    inscrit_le: datetime = Field(alias="date_joined")


@router.get("/csrf", response=CsrfSchema)
def jeton_csrf(request):
    """Donne un jeton CSRF et pose le cookie `csrftoken`. À appeler avant tout envoi de formulaire."""
    return {"csrf_token": get_token(request)}


@router.post(
    "/inscription",
    auth=exiger_csrf,
    response={201: UtilisateurSchema, 422: ErreurValidationSchema, 429: ErreurSchema},
)
def inscription(request, donnees: InscriptionSchema):
    ip = adresse_ip(request)
    if INSCRIPTIONS_PAR_IP.atteinte(ip):
        return Status(429, TROP_DE_TENTATIVES)
    INSCRIPTIONS_PAR_IP.compter(ip)

    email = donnees.email.strip().lower()
    pseudo = donnees.pseudo.strip()
    user = User(email=email, pseudo=pseudo)
    erreurs = {}

    # Règles du modèle : e-mail valide et unique, pseudo de 3 à 30 caractères autorisés.
    try:
        user.full_clean(exclude=["password"], validate_constraints=False)
    except DjangoValidationError as exc:
        erreurs = exc.message_dict

    # Le pseudo est unique sans tenir compte de la casse (Léa / léa).
    if "pseudo" not in erreurs and User.objects.filter(pseudo__iexact=pseudo).exists():
        erreurs["pseudo"] = ["Ce pseudo est déjà utilisé."]

    # Règles de mot de passe de Django (longueur, trop courant, trop proche du pseudo…).
    try:
        validate_password(donnees.password, user)
    except DjangoValidationError as exc:
        erreurs["password"] = exc.messages

    if erreurs:
        return Status(422, corps_422(erreurs))

    try:
        user = User.objects.create_user(email, pseudo, donnees.password)
    except IntegrityError:
        # Deux inscriptions identiques au même instant : la base a refusé la seconde.
        return Status(422, corps_422({"general": ["Ce compte existe déjà."]}))

    # Le joueur est connecté tout de suite après son inscription, et reçoit son lien de vérification.
    login(request, user)
    envoyer_verification_sans_echec(user)
    return Status(201, user)


@router.post(
    "/connexion",
    auth=exiger_csrf,
    response={
        200: UtilisateurSchema,
        401: ErreurSchema,
        422: ErreurValidationSchema,
        429: ErreurSchema,
    },
)
def connexion(request, donnees: ConnexionSchema):
    email = donnees.email.strip().lower()
    ip = adresse_ip(request)
    # Trop d'échecs : on refuse sans même regarder le mot de passe, même s'il est bon.
    if ECHECS_CONNEXION_PAR_IP.atteinte(ip) or ECHECS_CONNEXION_PAR_EMAIL.atteinte(
        email
    ):
        return Status(429, TROP_DE_TENTATIVES)

    # `authenticate` refuse aussi les comptes désactivés. Même message dans tous les cas d'échec :
    # on ne révèle pas si c'est l'e-mail ou le mot de passe qui est faux.
    user = authenticate(request, username=email, password=donnees.password)
    if user is None:
        ECHECS_CONNEXION_PAR_IP.compter(ip)
        ECHECS_CONNEXION_PAR_EMAIL.compter(email)
        return Status(401, {"detail": "E-mail ou mot de passe incorrect."})
    # Le joueur légitime repart de zéro ; le compteur par IP, lui, reste (une IP peut viser plusieurs comptes).
    ECHECS_CONNEXION_PAR_EMAIL.oublier(email)
    login(request, user)
    return user


@router.post("/deconnexion", auth=exiger_csrf, response={204: None})
def deconnexion(request):
    logout(request)
    return Status(204, None)


@router.get("/moi", response={200: UtilisateurSchema, 401: ErreurSchema})
def moi(request):
    """Utilisateur connecté, pour que le frontend sache s'il y a une session ouverte."""
    if not request.user.is_authenticated:
        return Status(401, {"detail": "Non connecté."})
    return request.user


@router.post(
    "/verification/envoyer",
    auth=exiger_csrf,
    response={204: None, 401: ErreurSchema, 429: ErreurSchema},
)
def renvoyer_verification(request):
    """Renvoie le lien de vérification au joueur connecté."""
    if not request.user.is_authenticated:
        return Status(401, {"detail": "Non connecté."})
    user = request.user
    if user.email_verifie:
        return Status(204, None)

    ip = adresse_ip(request)
    compte = str(user.pk)
    if ENVOIS_VERIFICATION_PAR_IP.atteinte(
        ip
    ) or ENVOIS_VERIFICATION_PAR_COMPTE.atteinte(compte):
        return Status(429, TROP_DE_TENTATIVES)
    ENVOIS_VERIFICATION_PAR_IP.compter(ip)
    ENVOIS_VERIFICATION_PAR_COMPTE.compter(compte)

    envoyer_verification_sans_echec(user)
    return Status(204, None)


@router.post(
    "/verification/confirmer",
    auth=exiger_csrf,
    response={200: ErreurSchema, 400: ErreurSchema},
)
def confirmer_verification(request, donnees: JetonSchema):
    """Valide l'adresse e-mail grâce au jeton du lien. Marche même sans être connecté."""
    user = utilisateur_du_jeton(donnees.jeton)
    if user is None:
        return Status(400, {"detail": "Ce lien est invalide ou a expiré."})
    if not user.email_verifie:
        user.email_verifie = True
        user.save(update_fields=["email_verifie"])
    return Status(200, {"detail": "Adresse e-mail confirmée."})
