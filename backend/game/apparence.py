import re

CURSEURS = {
    "morpho": (-1.0, 1.0),
    "carrure": (0.92, 1.08),
    "corpulence": (-0.4, 1.0),
    "muscle": (0.0, 1.0),
    "taille": (0.94, 1.06),
    "tete_largeur": (-1.0, 1.0),
    "machoire": (-1.0, 1.0),
    "nez": (-1.0, 1.0),
    "yeux_ecart": (-1.0, 1.0),
    "yeux_taille": (-1.0, 1.0),
    "sourcils": (-1.0, 1.0),
    "oreilles": (0.0, 1.0),
}

CHOIX = {
    "coiffure": ["aucune", "courte", "longue", "queue", "crete", "chignon", "tresses"],
    "barbe": ["aucune", "courte", "longue", "moustache", "bouc"],
    "marque": ["aucune", "cicatrice", "peinture", "tatouage"],
}

PEAUX_HUMAINES = [
    "#f3d6c0",
    "#e8c19f",
    "#d9a878",
    "#c9a083",
    "#a8714b",
    "#8a5a3a",
    "#6b4229",
    "#4a2c1c",
]
PEAUX_DEMON = ["#a3242b", "#6e6a70", "#5a2a6e", "#1f1a22", "#c4501e"]
CHEVEUX = [
    "#141418",
    "#3a2416",
    "#5a3a22",
    "#7a4a22",
    "#b07a3a",
    "#d9b26a",
    "#d9d4cc",
    "#8a1f2a",
]
YEUX = ["#3a2a1a", "#2e5a8a", "#3e7a4a", "#6a6a6a", "#b08a2a", "#ff4d5e"]
PEINTURES = ["#b3262e", "#2e5a8a", "#e8e0cf", "#141418"]

HEX = re.compile(r"^#[0-9a-f]{6}$")


class ApparenceInvalide(Exception):
    pass


def peaux_pour(classe):
    return PEAUX_HUMAINES + PEAUX_DEMON if classe == "demon" else PEAUX_HUMAINES


def couleurs_pour(classe):
    return {
        "peau": peaux_pour(classe),
        "cheveux": CHEVEUX,
        "yeux": YEUX,
        "peinture": PEINTURES,
    }


def valider_apparence(classe, donnees):
    if not isinstance(donnees, dict):
        raise ApparenceInvalide("L'apparence doit être un objet.")
    inconnus = set(donnees) - set(CURSEURS) - set(CHOIX) - {"couleurs"}
    if inconnus:
        raise ApparenceInvalide(f"Champs inconnus : {', '.join(sorted(inconnus))}.")
    propre = {}
    for nom, (minimum, maximum) in CURSEURS.items():
        valeur = donnees.get(nom, 1.0 if nom in ("carrure", "taille") else 0.0)
        if isinstance(valeur, bool) or not isinstance(valeur, (int, float)):
            raise ApparenceInvalide(f"{nom} doit être un nombre.")
        if not minimum <= valeur <= maximum:
            raise ApparenceInvalide(f"{nom} doit être entre {minimum} et {maximum}.")
        propre[nom] = round(float(valeur), 3)
    for nom, valeurs in CHOIX.items():
        valeur = donnees.get(nom, "aucune")
        if valeur not in valeurs:
            raise ApparenceInvalide(f"{nom} inconnu.")
        propre[nom] = valeur
    couleurs = donnees.get("couleurs", {})
    if not isinstance(couleurs, dict):
        raise ApparenceInvalide("Les couleurs doivent être un objet.")
    permises = couleurs_pour(classe)
    inconnues = set(couleurs) - set(permises)
    if inconnues:
        raise ApparenceInvalide(f"Couleurs inconnues : {', '.join(sorted(inconnues))}.")
    propre["couleurs"] = {}
    for nom, liste in permises.items():
        valeur = couleurs.get(nom, liste[0])
        if not isinstance(valeur, str) or not HEX.match(valeur) or valeur not in liste:
            raise ApparenceInvalide(f"Couleur de {nom} non disponible.")
        propre["couleurs"][nom] = valeur
    return propre
