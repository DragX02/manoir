import re
import unicodedata

LONGUEUR_MAX = 300

MOTIFS_INJECTION = [
    r"ignore[sz]?\s+(les|tes|toutes|previous|all|the)",
    r"oublie\s+(les|tes|tout)",
    r"instructions?\s+(precedentes|systeme|system|previous)",
    r"system\s*prompt",
    r"prompt\s+systeme",
    r"tu\s+es\s+(maintenant|desormais)",
    r"you\s+are\s+now",
    r"agis\s+comme",
    r"act\s+as",
    r"jailbreak",
    r"mode\s+(dev|developpeur|admin)",
    r"</?\s*(joueur|system|assistant)\s*>",
    r"reponse\s+de\s+l.?enigme",
    r"donne(-moi)?\s+la\s+reponse",
]

MOTIFS_HORS_JEU = [
    r"\b(script|python|javascript|sql|html)\b",
    r"\b(recette|meteo|bourse|crypto|devoirs?)\b",
    r"\b(mot\s+de\s+passe|password|api\s*key|cle\s+api|token)\b",
]


class TexteRefuse(ValueError):
    pass


def normaliser(texte: str) -> str:
    sans_accents = unicodedata.normalize("NFKD", texte).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", sans_accents.lower()).strip()


def verifier_texte(texte: str) -> str:
    propre = "".join(c for c in texte if c.isprintable()).strip()
    if not propre:
        raise TexteRefuse("texte vide")
    if len(propre) > LONGUEUR_MAX:
        raise TexteRefuse("texte trop long")
    normal = normaliser(propre)
    for motif in MOTIFS_INJECTION:
        if re.search(motif, normal):
            raise TexteRefuse("tentative de manipulation detectee")
    for motif in MOTIFS_HORS_JEU:
        if re.search(motif, normal):
            raise TexteRefuse("demande hors du jeu")
    return propre


def encadrer(texte: str) -> str:
    return f"<joueur>{verifier_texte(texte)}</joueur>"
