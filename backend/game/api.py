from datetime import datetime

from django.shortcuts import get_object_or_404
from ninja import Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from .enigmes import stock
from .enigmes.catalogue import CATEGORIES, TYPES_CONNUS
from .guide import demander
from .ia import ErreurIA
from .models import Partie, Theme
from .palette import PALETTE_DEFAUT, palette_valide
from .securite import DemandeRefusee
from .themes import obtenir_ou_generer

router = Router(tags=["themes"], auth=django_auth)
router_enigmes = Router(tags=["enigmes"])
router_parties = Router(tags=["parties"], auth=django_auth)

STATUTS = {"delai": 504, "panne": 503, "credit": 402, "inexploitable": 422}


class ThemeSchema(Schema):
    id: int
    nom: str
    accroche: str
    description: str
    ambiance: str
    lieux: list[str]
    antagoniste: str
    palette: dict[str, str]
    effet: str
    cree_le: datetime

    @staticmethod
    def resolve_palette(theme):
        return theme.palette if palette_valide(theme.palette) else PALETTE_DEFAUT


def refus_de(refus):
    return Status(
        429 if refus.raison == "rafale" else 400,
        {"detail": str(refus), "categorie": refus.raison},
    )


class NouveauThemeSchema(Schema):
    idee: str = Field(default="", max_length=120)


class ResultatThemeSchema(Schema):
    theme: ThemeSchema
    nouveau: bool


class ErreurIASchema(Schema):
    detail: str
    categorie: str


@router.get("", response=list[ThemeSchema])
def liste(request):
    return Theme.objects.filter(masque=False)[:100]


@router.get("/{theme_id}", response=ThemeSchema)
def detail(request, theme_id: int):
    return get_object_or_404(Theme, id=theme_id, masque=False)


@router.post(
    "",
    response={
        200: ResultatThemeSchema,
        201: ResultatThemeSchema,
        frozenset({400, 402, 422, 429, 503, 504}): ErreurIASchema,
    },
)
def obtenir(request, donnees: NouveauThemeSchema):
    try:
        theme, nouveau = obtenir_ou_generer(request.user, donnees.idee)
    except DemandeRefusee as refus:
        return refus_de(refus)
    except ErreurIA as erreur:
        return Status(
            STATUTS[erreur.categorie],
            {"detail": str(erreur), "categorie": erreur.categorie},
        )
    return Status(201 if nouveau else 200, {"theme": theme, "nouveau": nouveau})


class TypeEnigmeSchema(Schema):
    id: str
    nom: str
    description: str


class CategorieSchema(Schema):
    id: str
    nom: str
    types: list[TypeEnigmeSchema]


class NouvellePartieSchema(Schema):
    theme_id: int
    types: list[str] = Field(min_length=1, max_length=len(TYPES_CONNUS))


class ReponseSchema(Schema):
    reponse: dict


class ErreurSchema(Schema):
    detail: str


ERREURS_PARTIE = {
    frozenset({400, 404}): ErreurSchema,
    frozenset({402, 422, 503, 504}): ErreurIASchema,
}


def erreur_ia(erreur):
    return Status(
        STATUTS[erreur.categorie],
        {"detail": str(erreur), "categorie": erreur.categorie},
    )


def partie_de(request, partie_id):
    return get_object_or_404(
        Partie.objects.select_related("theme", "courante"),
        id=partie_id,
        joueur=request.user,
        statut=Partie.EN_COURS,
    )


@router_enigmes.get("/types", response=list[CategorieSchema])
def types_enigmes(request):
    return CATEGORIES


@router_parties.post("", response={201: dict, **ERREURS_PARTIE})
def creer_partie(request, donnees: NouvellePartieSchema):
    theme = Theme.objects.filter(id=donnees.theme_id, masque=False).first()
    if not theme:
        return Status(404, {"detail": "Ce thème n'existe pas."})
    if any(type_ not in TYPES_CONNUS for type_ in donnees.types):
        return Status(400, {"detail": "Un type d'énigme demandé n'existe pas."})
    try:
        partie = stock.demarrer(request.user, theme, donnees.types)
    except ErreurIA as erreur:
        return erreur_ia(erreur)
    return Status(201, stock.vue(partie))


@router_parties.get("/{partie_id}", response={200: dict, **ERREURS_PARTIE})
def reprendre(request, partie_id: int):
    partie = partie_de(request, partie_id)
    try:
        stock.assurer_courante(partie)
    except ErreurIA as erreur:
        return erreur_ia(erreur)
    return stock.vue(partie)


@router_parties.post("/{partie_id}/indice", response={200: dict, **ERREURS_PARTIE})
def indice(request, partie_id: int):
    partie = partie_de(request, partie_id)
    try:
        stock.assurer_courante(partie)
    except ErreurIA as erreur:
        return erreur_ia(erreur)
    stock.indice(partie)
    return stock.vue(partie)


@router_parties.post("/{partie_id}/reponse", response={200: dict, **ERREURS_PARTIE})
def repondre(request, partie_id: int, donnees: ReponseSchema):
    partie = partie_de(request, partie_id)
    try:
        return stock.repondre(partie, donnees.reponse)
    except ErreurIA as erreur:
        return erreur_ia(erreur)


class QuestionSchema(Schema):
    question: str = Field(max_length=500)


class ReponseGuideSchema(Schema):
    reponse: str
    competences: list[str]


@router_parties.post(
    "/{partie_id}/guide",
    response={
        200: ReponseGuideSchema,
        404: ErreurSchema,
        frozenset({400, 402, 422, 429, 503, 504}): ErreurIASchema,
    },
)
def guide(request, partie_id: int, donnees: QuestionSchema):
    partie = partie_de(request, partie_id)
    try:
        stock.assurer_courante(partie)
        return demander(partie, donnees.question)
    except DemandeRefusee as refus:
        return refus_de(refus)
    except ErreurIA as erreur:
        return erreur_ia(erreur)
