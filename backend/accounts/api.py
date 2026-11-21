from django.contrib.auth import login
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

from .models import User

router = Router(tags=["auth"])


class ExigerCsrf(AuthBase):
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
    password: str = Field(max_length=128)


class UtilisateurSchema(Schema):
    id: int
    email: str
    pseudo: str
    est_admin: bool


@router.get("/csrf", response=CsrfSchema)
def jeton_csrf(request):
    return {"csrf_token": get_token(request)}


@router.post(
    "/inscription",
    auth=exiger_csrf,
    response={201: UtilisateurSchema, 422: ErreurValidationSchema},
)
def inscription(request, donnees: InscriptionSchema):
    email = donnees.email.strip().lower()
    pseudo = donnees.pseudo.strip()
    user = User(email=email, pseudo=pseudo)
    erreurs = {}

    try:
        user.full_clean(exclude=["password"], validate_constraints=False)
    except DjangoValidationError as exc:
        erreurs = exc.message_dict

    if "pseudo" not in erreurs and User.objects.filter(pseudo__iexact=pseudo).exists():
        erreurs["pseudo"] = ["Ce pseudo est déjà utilisé."]

    try:
        validate_password(donnees.password, user)
    except DjangoValidationError as exc:
        erreurs["password"] = exc.messages

    if erreurs:
        return Status(422, corps_422(erreurs))

    try:
        user = User.objects.create_user(email, pseudo, donnees.password)
    except IntegrityError:
        return Status(422, corps_422({"general": ["Ce compte existe déjà."]}))

    login(request, user)
    return Status(201, user)
