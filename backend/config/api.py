from django.conf import settings
from ninja import NinjaAPI
from ninja.errors import ValidationError

from accounts.api import router as router_auth
from accounts.api_compte import router as router_compte
from accounts.api_reinitialisation import router as router_reinitialisation
from game.admin_api import router_admin
from game.api import router as router_themes
from game.api import router_enigmes, router_parties
from game.api_donjon import router_donjon
from game.api_tarifs import router_tarifs
from game.tableau_admin_api import router_tableau_admin

from .erreurs import corps_422

api = NinjaAPI(
    title="Le Manoir Valcourt",
    docs_url="/docs" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
)

api.add_router("/auth/", router_auth)
api.add_router("/auth/compte/", router_compte)
api.add_router("/auth/", router_reinitialisation)
api.add_router("/themes/", router_themes)
api.add_router("/enigmes/", router_enigmes)
api.add_router("/parties/", router_parties)
api.add_router("/admin/", router_admin)
api.add_router("/donjon/", router_donjon)
api.add_router("/tableau-admin/", router_tableau_admin)
api.add_router("/tarifs", router_tarifs)

MESSAGES_VALIDATION = {
    "missing": "Ce champ est obligatoire.",
    "string_too_long": "Ce champ est trop long.",
}


@api.exception_handler(ValidationError)
def donnees_invalides(request, exc):
    erreurs = {}
    for erreur in exc.errors:
        champ = str(erreur["loc"][-1]) if len(erreur["loc"]) > 2 else "general"
        message = MESSAGES_VALIDATION.get(erreur["type"], "Valeur invalide.")
        erreurs.setdefault(champ, []).append(message)
    return api.create_response(request, corps_422(erreurs), status=422)
