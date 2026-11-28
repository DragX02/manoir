import random

from ..garde import encadrer
from ..llm import ClientLLM, generer
from ..regles import RARETES, aura_pour_enchant, stats_armure, stats_arme, stats_potion
from ..schemas import TexteItem

ROLE = (
    "Agent Items. Tu donnes un nom court et une description d'ambiance a un objet du donjon. "
    "Tu ne donnes jamais de chiffres : ils sont calcules par le jeu."
)

TYPES = ("arme", "armure", "potion", "materiau")
SORTES_POTION = ("vie", "mana", "attaque")


def stats_pour(type_item: str, niveau: int, rarete: str, enchant: int, sorte: str) -> dict:
    if type_item == "arme":
        return stats_arme(niveau, rarete, enchant)
    if type_item == "armure":
        return stats_armure(niveau, rarete, enchant)
    if type_item == "potion":
        return stats_potion(niveau, sorte)
    return {}


async def creer_item(client: ClientLLM, type_item: str, niveau: int, rarete: str, theme: str, enchant: int = 0, sorte: str = "vie") -> dict:
    if type_item not in TYPES:
        raise ValueError(f"type inconnu : {type_item}")
    if rarete not in RARETES:
        raise ValueError(f"rarete inconnue : {rarete}")
    if type_item == "potion" and sorte not in SORTES_POTION:
        raise ValueError(f"sorte de potion inconnue : {sorte}")
    detail = f"potion de {sorte}" if type_item == "potion" else type_item
    consigne = f"Objet : {detail}, rarete {rarete}, niveau {niveau}, theme {encadrer(theme)}."
    texte = await generer(client, ROLE, consigne, TexteItem)
    item = {
        "type": type_item,
        "niveau": niveau,
        "rarete": rarete,
        "enchant": enchant,
        "stats": stats_pour(type_item, niveau, rarete, enchant, sorte),
        "aura": aura_pour_enchant(enchant) if enchant else None,
        **texte.model_dump(),
    }
    if type_item == "potion":
        item["sorte"] = sorte
    return item


def tirer_butin(niveau: int, source: str, graine: int) -> list[dict]:
    hasard = random.Random(graine)
    nombre = {"monstre": 1, "sous_boss": 3, "boss": 5}[source]
    poids_rarete = {"monstre": [70, 22, 7, 1], "sous_boss": [30, 45, 20, 5], "boss": [0, 40, 40, 20]}[source]
    butin = []
    for _ in range(nombre):
        type_item = hasard.choices(TYPES, weights=[25, 25, 30, 20])[0]
        rarete = hasard.choices(list(RARETES), weights=poids_rarete)[0]
        tirage = {"type": type_item, "niveau": niveau, "rarete": rarete}
        if type_item == "potion":
            tirage["sorte"] = hasard.choice(SORTES_POTION)
        butin.append(tirage)
    return butin
