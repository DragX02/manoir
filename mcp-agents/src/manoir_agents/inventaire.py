import random

from .regles import (
    IDENTIFICATION,
    PARCHEMIN_INCONNU,
    PARCHEMINS,
    REVELATIONS,
    TAILLE_SAC,
    fabriquer,
    stats_arme,
    stats_armure,
    tenter_enchant,
)


def ajouter_objet(inventaire: dict, objet: dict) -> dict:
    return {**inventaire, "objets": inventaire["objets"] + [objet]}


def ajouter_matiere(inventaire: dict, matiere: str, quantite: int = 1) -> dict:
    matieres = dict(inventaire["matieres"])
    matieres[matiere] = matieres.get(matiere, 0) + quantite
    return {**inventaire, "matieres": matieres}


def fabriquer_dans(inventaire: dict, formule: str) -> dict:
    return {**inventaire, "matieres": fabriquer(formule, inventaire["matieres"])}


def enchanter_objet(inventaire: dict, objet_id: str, hasard: random.Random) -> tuple[dict, dict]:
    objet = next((o for o in inventaire["objets"] if o["id"] == objet_id), None)
    if objet is None:
        raise ValueError("objet introuvable dans l'inventaire")
    if objet["type"] not in PARCHEMINS:
        raise ValueError("seules les armes et armures s'enchantent")
    if not identifie(objet):
        raise ValueError("il faut d'abord identifier cet objet")
    parchemin = PARCHEMINS[objet["type"]]
    if inventaire["matieres"].get(parchemin, 0) < 1:
        raise ValueError(f"il faut un {parchemin}")
    resultat = tenter_enchant(objet["type"], objet["enchant"], hasard)
    matieres = dict(inventaire["matieres"])
    matieres[parchemin] -= 1
    if matieres[parchemin] == 0:
        del matieres[parchemin]
    if objet["type"] == "arme":
        stats = stats_arme(objet["niveau"], objet["rarete"], resultat["enchant"])
    else:
        stats = stats_armure(objet["niveau"], objet["rarete"], resultat["enchant"], objet.get("emplacement"))
    nouvel_objet = {**objet, "enchant": resultat["enchant"], "aura": resultat["aura"], "stats": stats}
    objets = [nouvel_objet if o["id"] == objet_id else o for o in inventaire["objets"]]
    return {"objets": objets, "matieres": matieres}, resultat


def retirer_potion(inventaire: dict, objet_id: str) -> tuple[dict, dict]:
    objet = next((o for o in inventaire["objets"] if o["id"] == objet_id), None)
    if objet is None:
        raise ValueError("objet introuvable dans l'inventaire")
    if objet["type"] != "potion":
        raise ValueError("seules les potions se boivent")
    if not identifie(objet):
        raise ValueError("il faut d'abord identifier cette potion")
    return jeter(inventaire, objet_id), objet


NOMS_INCONNUS = {
    "arme": "Arme inconnue",
    "potion": "Potion inconnue",
    "tete": "Casque inconnu",
    "torse": "Plastron inconnu",
    "mains": "Gants inconnus",
    "jambes": "Jambières inconnues",
    "pieds": "Bottes inconnues",
}


def identifie(objet: dict) -> bool:
    return objet.get("identifie", True)


def masquer(objet: dict) -> dict:
    if identifie(objet):
        return objet
    vu = {
        "id": objet["id"],
        "type": objet["type"],
        "rarete": objet["rarete"],
        "identifie": False,
        "niveau": 0,
        "enchant": 0,
        "aura": None,
        "stats": {},
        "description": "Il faut un parchemin d'identification pour savoir ce que c'est.",
    }
    if objet["type"] == "armure":
        vu["emplacement"] = objet.get("emplacement", "torse")
    vu["nom"] = NOMS_INCONNUS[vu.get("emplacement", objet["type"])]
    return vu


def vue(inventaire: dict) -> dict:
    return {**inventaire, "objets": [masquer(o) for o in inventaire["objets"]]}


def cles(inventaire: dict) -> list[str]:
    return [o["id"] for o in inventaire["objets"]] + [f"m:{m}" for m in inventaire["matieres"]]


def ranger(inventaire: dict) -> dict:
    presentes = cles(inventaire)
    cases = {}
    prises = set()
    for cle, case in inventaire.get("cases", {}).items():
        if cle in presentes and isinstance(case, int) and 0 <= case < TAILLE_SAC and case not in prises:
            cases[cle] = case
            prises.add(case)
    libres = (c for c in range(TAILLE_SAC) if c not in prises)
    for cle in presentes:
        if cle not in cases:
            case = next(libres, None)
            if case is None:
                break
            cases[cle] = case
    return {**inventaire, "cases": cases}


def verifier_cle(inventaire: dict, cle: str):
    if cle not in cles(inventaire):
        raise ValueError("objet introuvable dans l'inventaire")


def deplacer(inventaire: dict, cle: str, case: int) -> dict:
    verifier_cle(inventaire, cle)
    if not 0 <= case < TAILLE_SAC:
        raise ValueError("case hors du sac")
    cases = dict(ranger(inventaire)["cases"])
    occupant = next((k for k, v in cases.items() if v == case), None)
    origine = cases.get(cle)
    cases[cle] = case
    if occupant and occupant != cle:
        if origine is None:
            del cases[occupant]
        else:
            cases[occupant] = origine
    return {**inventaire, "cases": cases}


def jeter(inventaire: dict, cle: str) -> dict:
    verifier_cle(inventaire, cle)
    cases = {k: v for k, v in inventaire.get("cases", {}).items() if k != cle}
    if cle.startswith("m:"):
        matieres = {m: q for m, q in inventaire["matieres"].items() if m != cle[2:]}
        return {**inventaire, "matieres": matieres, "cases": cases}
    objets = [o for o in inventaire["objets"] if o["id"] != cle]
    return {**inventaire, "objets": objets, "cases": cases}


def retirer_matiere(matieres: dict, nom: str) -> dict:
    matieres = dict(matieres)
    matieres[nom] -= 1
    if matieres[nom] == 0:
        del matieres[nom]
    return matieres


def identifier(inventaire: dict, cle: str, hasard: random.Random) -> tuple[dict, dict]:
    verifier_cle(inventaire, cle)
    if inventaire["matieres"].get(IDENTIFICATION, 0) < 1:
        raise ValueError("il faut un parchemin d'identification")
    if cle == f"m:{PARCHEMIN_INCONNU}":
        matieres = retirer_matiere(retirer_matiere(inventaire["matieres"], IDENTIFICATION), PARCHEMIN_INCONNU)
        revele = hasard.choice(REVELATIONS)
        matieres[revele] = matieres.get(revele, 0) + 1
        return {**inventaire, "matieres": matieres}, {"matiere": revele}
    objet = next((o for o in inventaire["objets"] if o["id"] == cle), None)
    if objet is None or identifie(objet):
        raise ValueError("rien a identifier")
    objet = {**objet, "identifie": True}
    objets = [objet if o["id"] == cle else o for o in inventaire["objets"]]
    matieres = retirer_matiere(inventaire["matieres"], IDENTIFICATION)
    return {**inventaire, "objets": objets, "matieres": matieres}, {"objet": objet}
