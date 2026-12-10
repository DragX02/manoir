import random
import uuid

from ..depot import Depot
from ..garde import encadrer
from ..llm import ClientLLM, generer
from ..regles import CLASSES, EMPLACEMENTS, MATERIAUX, PARCHEMIN_INCONNU, RARETES, aura_pour_enchant, stats_armure, stats_arme, stats_potion
from ..schemas import TexteItem
from ..skills import charger

ROLE = charger("items")

TYPES = ("arme", "armure", "potion", "materiau")
CHANCE_PARCHEMIN = 0.25
SORTES_POTION = ("vie", "mana", "attaque")
VARIANTES_MAX = 5


NOMS_DEPART = {
    "tete": "Coiffe",
    "torse": "Tenue",
    "mains": "Gants",
    "jambes": "Jambieres",
    "pieds": "Bottes",
    "arme": "Arme",
}
TITRES_CLASSE = {
    "guerrier": "du guerrier",
    "mage": "du mage",
    "rodeur": "du rodeur",
    "assassin": "de l'assassin",
    "healer": "du soigneur",
    "demon": "du demon",
}
SANS_COIFFE = ("mage", "rodeur", "healer", "demon")


def stats_pour(type_item: str, niveau: int, rarete: str, enchant: int, sorte: str, emplacement: str | None = None) -> dict:
    if type_item == "arme":
        return stats_arme(niveau, rarete, enchant)
    if type_item == "armure":
        return stats_armure(niveau, rarete, enchant, emplacement)
    return stats_potion(niveau, sorte)


async def texte_item(client: ClientLLM, depot: Depot, type_item: str, rarete: str, theme: str, sorte: str, hasard: random.Random, emplacement: str | None = None) -> tuple[TexteItem, bool]:
    cle = {"type": type_item, "rarete": rarete, "theme": theme, "sorte": sorte if type_item == "potion" else ""}
    if emplacement:
        cle["emplacement"] = emplacement
    connus = depot.textes(cle)
    if len(connus) >= VARIANTES_MAX:
        return TexteItem.model_validate(hasard.choice(connus)), True
    detail = f"potion de {sorte}" if type_item == "potion" else type_item
    if emplacement:
        detail = f"armure ({emplacement})"
    deja = ", ".join(t["nom"] for t in connus)
    consigne = f"Objet : {detail}, rarete {rarete}, theme {encadrer(theme)}."
    if deja:
        consigne += f" Noms deja utilises, a ne pas reprendre : {deja}."
    texte = await generer(client, ROLE, consigne, TexteItem)
    depot.ajouter_texte(cle, texte.model_dump())
    return texte, False


async def creer_item(client: ClientLLM, depot: Depot, type_item: str, niveau: int, rarete: str, theme: str, enchant: int = 0, sorte: str = "vie", hasard: random.Random | None = None, emplacement: str | None = None) -> dict:
    hasard = hasard or random.Random()
    if type_item not in ("arme", "armure", "potion"):
        raise ValueError(f"type inconnu : {type_item}")
    if rarete not in RARETES:
        raise ValueError(f"rarete inconnue : {rarete}")
    if type_item == "potion" and sorte not in SORTES_POTION:
        raise ValueError(f"sorte de potion inconnue : {sorte}")
    if type_item == "armure":
        emplacement = emplacement or hasard.choice(list(EMPLACEMENTS))
        if emplacement not in EMPLACEMENTS:
            raise ValueError(f"emplacement inconnu : {emplacement}")
    else:
        emplacement = None
    texte, _ = await texte_item(client, depot, type_item, rarete, theme, sorte, hasard, emplacement)
    item = {
        "id": uuid.uuid4().hex,
        "type": type_item,
        "niveau": niveau,
        "rarete": rarete,
        "enchant": enchant,
        "stats": stats_pour(type_item, niveau, rarete, enchant, sorte, emplacement),
        "aura": aura_pour_enchant(enchant) if enchant else None,
        **texte.model_dump(),
    }
    if type_item == "potion":
        item["sorte"] = sorte
    if emplacement:
        item["emplacement"] = emplacement
    return item


def equipement_depart(classe: str) -> list[dict]:
    if classe not in CLASSES:
        raise ValueError(f"classe inconnue : {classe}")
    titre = TITRES_CLASSE[classe]
    objets = []
    for emplacement in EMPLACEMENTS:
        if emplacement == "tete" and classe in SANS_COIFFE:
            continue
        objets.append({
            "id": uuid.uuid4().hex,
            "type": "armure",
            "emplacement": emplacement,
            "modele": f"depart_{classe}",
            "depart": True,
            "niveau": 1,
            "rarete": "commun",
            "enchant": 0,
            "stats": stats_armure(1, "commun", 0, emplacement),
            "aura": None,
            "nom": f"{NOMS_DEPART[emplacement]} {titre}",
            "description": "L'equipement que tu portais en entrant dans le manoir.",
        })
    objets.append({
        "id": uuid.uuid4().hex,
        "type": "arme",
        "depart": True,
        "niveau": 1,
        "rarete": "commun",
        "enchant": 0,
        "stats": stats_arme(1, "commun", 0),
        "aura": None,
        "nom": f"{NOMS_DEPART['arme']} {titre}",
        "description": "L'arme que tu portais en entrant dans le manoir.",
    })
    return objets


def tirer_butin(niveau: int, source: str, graine: int) -> list[dict]:
    hasard = random.Random(graine)
    nombre = {"monstre": 1, "sous_boss": 3, "boss": 5}[source]
    poids_rarete = {"monstre": [70, 22, 7, 1], "sous_boss": [30, 45, 20, 5], "boss": [0, 40, 40, 20]}[source]
    butin = []
    for _ in range(nombre):
        type_item = hasard.choices(TYPES, weights=[25, 25, 30, 20])[0]
        if type_item == "materiau":
            if hasard.random() < CHANCE_PARCHEMIN:
                butin.append({"type": "materiau", "matiere": PARCHEMIN_INCONNU, "quantite": 1})
                continue
            butin.append({"type": "materiau", "matiere": hasard.choice(MATERIAUX), "quantite": hasard.randint(1, 3)})
            continue
        tirage = {"type": type_item, "niveau": niveau, "rarete": hasard.choices(list(RARETES), weights=poids_rarete)[0]}
        if type_item == "potion":
            tirage["sorte"] = hasard.choice(SORTES_POTION)
        if type_item == "armure":
            tirage["emplacement"] = hasard.choice(list(EMPLACEMENTS))
        butin.append(tirage)
    return butin
