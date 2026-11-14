from datetime import datetime

from django.shortcuts import get_object_or_404
from ninja import Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from .enigmes import CATEGORIES, TYPES_CONNUS, nettoyer_types
from .ia import ErreurIA
from .models import Partie, Theme
from .palette import PALETTE_DEFAUT, palette_valide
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
    return Theme.objects.all()[:100]


@router.get("/{theme_id}", response=ThemeSchema)
def detail(request, theme_id: int):
    return get_object_or_404(Theme, id=theme_id)


@router.post(
    "",
    response={
        200: ResultatThemeSchema,
        201: ResultatThemeSchema,
        frozenset({402, 422, 503, 504}): ErreurIASchema,
    },
)
def obtenir(request, donnees: NouveauThemeSchema):
    try:
        theme, nouveau = obtenir_ou_generer(request.user, donnees.idee)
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


class PartieSchema(Schema):
    id: int
    theme: ThemeSchema
    types: list[str]
    niveau: int
    reussites: int
    cree_le: datetime


class ErreurSchema(Schema):
    detail: str


@router_enigmes.get("/types", response=list[CategorieSchema])
def types_enigmes(request):
    return CATEGORIES


@router_parties.post(
    "", response={201: PartieSchema, 404: ErreurSchema, 422: ErreurSchema}
)
def creer_partie(request, donnees: NouvellePartieSchema):
    theme = Theme.objects.filter(id=donnees.theme_id).first()
    if not theme:
        return Status(404, {"detail": "Ce thème n'existe pas."})
    types = nettoyer_types(donnees.types)
    if len(types) != len(set(donnees.types)):
        return Status(422, {"detail": "Un type d'énigme demandé n'existe pas."})
    partie = Partie.objects.create(joueur=request.user, theme=theme, types=types)
    return Status(201, partie)


@router_parties.get("/{partie_id}", response=PartieSchema)
def detail_partie(request, partie_id: int):
    return get_object_or_404(Partie, id=partie_id, joueur=request.user)
