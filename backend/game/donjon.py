import re

CLASSES = ("guerrier", "mage", "rodeur", "assassin", "healer", "demon")
STATS = ("force", "vitalite", "agilite", "intelligence", "chance")
POINTS_PAR_NIVEAU = 5
NIVEAU_MAX = 60
COMPETENCE_MAX = 10
SOURCES_BUTIN = {"monstre": 40, "sous_boss": 3, "boss": 1}
ASSETS_PAR_PARTIE = 8
CHAPITRES_CAMPAGNE = 10
FOUILLES_PAR_PARTIE = 20
FORMULES = ("parchemin_arme", "parchemin_armure", "parchemin_identification")
TAILLE_SAC = 40
ORIGINES = ("heritier", "chasseur", "erudit", "egare")
ID_COMPETENCE = re.compile(r"^[a-z_]{2,16}$")


def experience_requise(niveau):
    return int(100 * niveau**1.5)


def niveau_pour(experience):
    niveau = 1
    reste = experience
    while niveau < NIVEAU_MAX and reste >= experience_requise(niveau):
        reste -= experience_requise(niveau)
        niveau += 1
    return niveau


def progression(experience):
    niveau = niveau_pour(experience)
    deja = sum(experience_requise(n) for n in range(1, niveau))
    return {
        "niveau": niveau,
        "experience": experience,
        "dans_niveau": experience - deja,
        "pour_niveau": experience_requise(niveau),
    }


def problemes_profil(classe, niveau, stats, competences):
    problemes = []
    if classe not in CLASSES:
        problemes.append("classe inconnue")
    if set(stats) - set(STATS):
        problemes.append("statistique inconnue")
    if any(not isinstance(v, int) or v < 0 for v in stats.values()):
        problemes.append("statistiques invalides")
    elif sum(stats.values()) > niveau * POINTS_PAR_NIVEAU:
        problemes.append("trop de points de statistiques")
    if len(competences) > 9 or any(not ID_COMPETENCE.match(c) for c in competences):
        problemes.append("compétences invalides")
    elif any(
        not isinstance(v, int) or not 1 <= v <= COMPETENCE_MAX
        for v in competences.values()
    ):
        problemes.append("niveaux de compétence invalides")
    elif sum(v - 1 for v in competences.values()) > niveau:
        problemes.append("trop de points de compétence")
    return problemes
