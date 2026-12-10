from typing import Literal

from pydantic import BaseModel, Field, field_validator

Vec3 = tuple[float, float, float]
Hex = str


def verifier_hex(valeur: str) -> str:
    if len(valeur) != 7 or valeur[0] != "#":
        raise ValueError("couleur hex attendue")
    int(valeur[1:], 16)
    return valeur.lower()


class Piece(BaseModel):
    forme: Literal["box", "sphere", "cylinder", "cone", "torus", "capsule"]
    taille: Vec3
    position: Vec3
    rotation: Vec3 = (0.0, 0.0, 0.0)
    couleur: Hex
    metal: float = Field(0.0, ge=0, le=1)
    rugosite: float = Field(0.7, ge=0, le=1)

    _couleur = field_validator("couleur")(verifier_hex)


class Asset(BaseModel):
    nom: str = Field(max_length=60)
    type: Literal["personnage", "monstre", "arme", "armure", "potion", "decor"]
    pieces: list[Piece] = Field(min_length=1, max_length=40)
    point_attache: Vec3 = (0.0, 0.0, 0.0)
    emission: Hex | None = None


class TexteItem(BaseModel):
    nom: str = Field(max_length=60)
    description: str = Field(max_length=300)


class Palette(BaseModel):
    principale: Hex
    secondaire: Hex
    accent: Hex
    sol: Hex
    murs: Hex

    _hex = field_validator("principale", "secondaire", "accent", "sol", "murs")(verifier_hex)


class DescriptionSalle(BaseModel):
    id: str
    nom: str = Field(max_length=60)
    description: str = Field(max_length=300)


class Ambiance(BaseModel):
    palette: Palette
    salles: list[DescriptionSalle]


class Indice(BaseModel):
    salle_id: str
    sous_boss: str = Field(max_length=60)
    texte: str = Field(max_length=300)
    item_cle: str = Field(max_length=60)
    dilemme: str = Field(min_length=10, max_length=220)
    option_a: str = Field(min_length=3, max_length=60)
    option_b: str = Field(min_length=3, max_length=60)
    suite_a: str = Field(min_length=10, max_length=220)
    suite_b: str = Field(min_length=10, max_length=220)


class Quete(BaseModel):
    titre: str = Field(max_length=80)
    intro: str = Field(max_length=600)
    indices: list[Indice] = Field(min_length=1, max_length=6)
    boss: str = Field(max_length=60)
    enigme: str = Field(max_length=400)
    reponse: str = Field(max_length=60)
    avancee: str = Field(min_length=10, max_length=200)


class PlanCampagne(BaseModel):
    coupable: str = Field(min_length=3, max_length=30, pattern=r"^[^\W\d_]+(?:[ '’-][^\W\d_]+)?$")
    allie: str = Field(min_length=3, max_length=40)
    fils: list[str] = Field(min_length=3, max_length=4)
    secret: str = Field(min_length=10, max_length=300)


class Solution(BaseModel):
    reponse: str = Field(max_length=60)
