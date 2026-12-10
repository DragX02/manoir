CLASSES = ["guerrier", "mage", "rodeur", "assassin", "healer", "demon"]

RARETES = {
    "commun": 1.0,
    "rare": 1.25,
    "epique": 1.6,
    "legendaire": 2.0,
}

AURAS = [
    (4, 6, "bleu", "#3b82f6"),
    (7, 9, "violet", "#8b5cf6"),
    (10, 12, "rouge", "#ef4444"),
    (13, 15, "orange", "#f97316"),
    (16, 18, "jaune", "#facc15"),
    (19, 19, "blanc", "#ffffff"),
    (20, 20, "eclat", "#ffffff"),
]


def aura_pour_enchant(enchant: int) -> dict | None:
    if enchant < 1 or enchant > 20:
        raise ValueError("enchant entre 1 et 20")
    for minimum, maximum, nom, couleur in AURAS:
        if minimum <= enchant <= maximum:
            return {"nom": nom, "couleur": couleur, "unique": enchant == 20}
    return None


def bonus_enchant(enchant: int) -> dict:
    bonus = {"degats_pct": enchant * 4, "soins_pct": enchant * 4, "vitesse_pct": 0, "critique_pct": 0}
    if enchant >= 10:
        bonus["vitesse_pct"] = (enchant - 9) * 2
    if enchant >= 13:
        bonus["critique_pct"] = (enchant - 12) * 1.5
    return bonus


def stats_arme(niveau: int, rarete: str, enchant: int = 0) -> dict:
    base = round((8 + niveau * 3) * RARETES[rarete])
    multiplicateur = 1 + bonus_enchant(enchant)["degats_pct"] / 100 if enchant else 1
    return {"degats": round(base * multiplicateur)}


EMPLACEMENTS = {"tete": 0.2, "torse": 0.4, "mains": 0.1, "jambes": 0.2, "pieds": 0.1}


def stats_armure(niveau: int, rarete: str, enchant: int = 0, emplacement: str | None = None) -> dict:
    part = EMPLACEMENTS[emplacement] if emplacement else 1.0
    base = max(1, round((5 + niveau * 2) * RARETES[rarete] * part))
    multiplicateur = 1 + enchant * 0.04
    return {"armure": round(base * multiplicateur)}


def stats_potion(niveau: int, sorte: str) -> dict:
    if sorte == "vie":
        return {"soin": 40 + niveau * 15}
    if sorte == "mana":
        return {"mana": 30 + niveau * 10}
    return {"bonus_attaque_pct": 10 + niveau, "duree_s": 30}


def points_stats_par_niveau() -> int:
    return 5


ENCHANT_MAX = 20
ENCHANT_GARANTI = 5

CHANCES_ENCHANT = {
    6: 0.80,
    7: 0.70,
    8: 0.60,
    9: 0.50,
    10: 0.42,
    11: 0.35,
    12: 0.29,
    13: 0.24,
    14: 0.20,
    15: 0.16,
    16: 0.13,
    17: 0.10,
    18: 0.08,
    19: 0.06,
    20: 0.04,
}

PARCHEMINS = {"arme": "parchemin_arme", "armure": "parchemin_armure"}

MATERIAUX = ["poudre_d_os", "cuir_tanne", "encre_de_sang"]

ETOFFES = {
    "etoffe_runique": "Etoffe runique",
    "etoffe_spectrale": "Etoffe spectrale",
}

FORMULES = {
    "parchemin_arme": {"etoffe_runique": 1, "poudre_d_os": 3, "encre_de_sang": 1},
    "parchemin_armure": {"etoffe_spectrale": 1, "cuir_tanne": 3, "encre_de_sang": 1},
    "parchemin_identification": {"poudre_d_os": 1, "encre_de_sang": 1},
}

IDENTIFICATION = "parchemin_identification"
PARCHEMIN_INCONNU = "parchemin_inconnu"
REVELATIONS = ["parchemin_identification", "parchemin_arme", "parchemin_armure"]
TAILLE_SAC = 40


def chance_enchant(cible: int) -> float:
    if cible < 1 or cible > ENCHANT_MAX:
        raise ValueError("niveau d'enchantement entre 1 et 20")
    if cible <= ENCHANT_GARANTI:
        return 1.0
    return CHANCES_ENCHANT[cible]


def tenter_enchant(type_item: str, enchant_actuel: int, hasard) -> dict:
    if type_item not in PARCHEMINS:
        raise ValueError("seules les armes et armures s'enchantent")
    if enchant_actuel < 0 or enchant_actuel >= ENCHANT_MAX:
        raise ValueError("enchantement deja au maximum")
    cible = enchant_actuel + 1
    chance = chance_enchant(cible)
    reussi = hasard.random() < chance
    nouveau = cible if reussi else 0
    return {
        "reussi": reussi,
        "enchant": nouveau,
        "chance": chance,
        "parchemin_consomme": PARCHEMINS[type_item],
        "aura": aura_pour_enchant(nouveau) if nouveau else None,
        "chance_suivante": chance_enchant(nouveau + 1) if nouveau < ENCHANT_MAX else None,
    }


def fabriquer(formule: str, inventaire: dict[str, int]) -> dict[str, int]:
    if formule not in FORMULES:
        raise ValueError(f"formule inconnue : {formule}")
    manquants = {m: q - inventaire.get(m, 0) for m, q in FORMULES[formule].items() if inventaire.get(m, 0) < q}
    if manquants:
        raise ValueError(f"il manque : {manquants}")
    resultat = dict(inventaire)
    for matiere, quantite in FORMULES[formule].items():
        resultat[matiere] -= quantite
        if resultat[matiere] == 0:
            del resultat[matiere]
    resultat[formule] = resultat.get(formule, 0) + 1
    return resultat
