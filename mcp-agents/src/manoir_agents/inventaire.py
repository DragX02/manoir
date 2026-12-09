import random

from .regles import PARCHEMINS, fabriquer, stats_armure, stats_arme, tenter_enchant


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
    objets = [o for o in inventaire["objets"] if o["id"] != objet_id]
    return {**inventaire, "objets": objets}, objet
