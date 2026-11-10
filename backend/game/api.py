from datetime import datetime

from django.shortcuts import get_object_or_404
from ninja import Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from .ia import ErreurIA
from .models import Theme
from .themes import obtenir_ou_generer

router = Router(tags=["themes"], auth=django_auth)

STATUTS = {"delai": 504, "panne": 503, "credit": 402, "inexploitable": 422}


class ThemeSchema(Schema):
    id: int
    nom: str
    accroche: str
    description: str
    ambiance: str
    lieux: list[str]
    antagoniste: str
    cree_le: datetime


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
