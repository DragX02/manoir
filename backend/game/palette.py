import re

from pydantic import BaseModel, ConfigDict, Field

HEX = r"^#[0-9a-fA-F]{6}$"

EFFETS = ("bougies", "brume", "givre")

PALETTE_DEFAUT = {
    "fond": "#120809",
    "panneau": "#1c0f10",
    "sol": "#2b1517",
    "sol2": "#331a1c",
    "mur": "#5a2328",
    "accent": "#b3122a",
    "sur_accent": "#fbefe6",
    "lueur": "#f0a64a",
    "texte": "#ecdfcc",
}

PAIRES_LISIBLES = [
    ("texte", "fond"),
    ("texte", "panneau"),
    ("sur_accent", "accent"),
]


class PaletteIA(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fond: str = Field(pattern=HEX)
    panneau: str = Field(pattern=HEX)
    sol: str = Field(pattern=HEX)
    sol2: str = Field(pattern=HEX)
    mur: str = Field(pattern=HEX)
    accent: str = Field(pattern=HEX)
    sur_accent: str = Field(pattern=HEX)
    lueur: str = Field(pattern=HEX)
    texte: str = Field(pattern=HEX)


def luminance(couleur):
    canaux = [int(couleur[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    lineaires = [
        c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in canaux
    ]
    rouge, vert, bleu = lineaires
    return 0.2126 * rouge + 0.7152 * vert + 0.0722 * bleu


def contraste(couleur_a, couleur_b):
    claire, sombre = sorted([luminance(couleur_a), luminance(couleur_b)], reverse=True)
    return (claire + 0.05) / (sombre + 0.05)


def verifier_palette(palette):
    problemes = []
    for premier, second in PAIRES_LISIBLES:
        if contraste(palette[premier], palette[second]) < 4.5:
            problemes.append(
                f"palette : {premier} sur {second} n'est pas assez lisible (contraste 4.5 minimum)"
            )
    if luminance(palette["fond"]) > 0.05:
        problemes.append("palette : le fond doit rester très sombre")
    return problemes


def palette_valide(palette):
    if not isinstance(palette, dict) or set(palette) != set(PALETTE_DEFAUT):
        return False
    return all(re.match(HEX, str(valeur)) for valeur in palette.values())
