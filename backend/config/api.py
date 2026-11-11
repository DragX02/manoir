"""Point d'entrée de l'API (django-ninja), montée sur /api/ dans urls.py."""

from django.conf import settings
from ninja import NinjaAPI
from ninja.errors import ValidationError

from accounts.api import router as router_auth
from accounts.api_compte import router as router_compte
from accounts.api_reinitialisation import router as router_reinitialisation
from game.api import router as router_themes

from .erreurs import corps_422

# La documentation interactive (/api/docs) n'existe qu'en développement.
api = NinjaAPI(
    title="Le Manoir Valcourt",
    docs_url="/docs" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)

api.add_router("/auth/", router_auth)
api.add_router("/auth/compte/", router_compte)
api.add_router("/auth/", router_reinitialisation)
api.add_router("/themes/", router_themes)

MESSAGES_VALIDATION = {
    "missing": "Ce champ est obligatoire.",
    "string_too_long": "Ce champ est trop long.",
}


@api.exception_handler(ValidationError)
def donnees_invalides(request, exc):
    """Traduit en français les erreurs de validation automatiques (champ absent, trop long…)."""
    erreurs = {}
    for erreur in exc.errors:
        # `loc` ressemble à ["body", "donnees", "email"] : le dernier élément est le champ.
        champ = str(erreur["loc"][-1]) if len(erreur["loc"]) > 2 else "general"
        message = MESSAGES_VALIDATION.get(erreur["type"], "Valeur invalide.")
        erreurs.setdefault(champ, []).append(message)
    return api.create_response(request, corps_422(erreurs), status=422)
