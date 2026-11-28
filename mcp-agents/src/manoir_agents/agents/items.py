import random
import uuid

from ..depot import Depot
from ..garde import encadrer
from ..llm import ClientLLM, generer
from ..regles import MATERIAUX, RARETES, aura_pour_enchant, stats_armure, stats_arme, stats_potion
from ..schemas import TexteItem

ROLE = (
    "Agent Items. Tu donnes un nom court et une description d'ambiance a un objet du donjon. "
    "Tu ne donnes jamais de chiffres : ils sont calcules par le jeu."
)

TYPES = ("arme", "armure", "potion", "materiau")
SORTES_POTION = ("vie", "mana", "attaque")
VARIANTES_MAX = 5


def stats_pour(type_item: str, niveau: int, rarete: str, enchant: int, sorte: str) -> dict:
    if type_item == "arme":
        return stats_arme(niveau, rarete, enchant)
    if type_item == "armure":
        return stats_armure(niveau, rarete, enchant)
    return stats_potion(niveau, sorte)


async def texte_item(client: ClientLLM, depot: Depot, type_item: str, rarete: str, theme: str, sorte: str, hasard: random.Random) -> tuple[TexteItem, bool]:
    cle = {"type": type_item, "rarete": rarete, "theme": theme, "sorte": sorte if type_item == "potion" else ""}
    connus = depot.textes(cle)
    if len(connus) >= VARIANTES_MAX:
        return TexteItem.model_validate(hasard.choice(connus)), True
    detail = f"potion de {sorte}" if type_item == "potion" else type_item
    deja = ", ".join(t["nom"] for t in connus)
    consigne = f"Objet : {detail}, rarete {rarete}, theme {encadrer(theme)}."
    if deja:
        consigne += f" Noms deja utilises, a ne pas reprendre : {deja}."
    texte = await generer(client, ROLE, consigne, TexteItem)
    depot.ajouter_texte(cle, texte.model_dump())
    return texte, False


async def creer_item(client: ClientLLM, depot: Depot, type_item: str, niveau: int, rarete: str, theme: str, enchant: int = 0, sorte: str = "vie", hasard: random.Random | None = None) -> dict:
    hasard = hasard or random.Random()
    if type_item not in ("arme", "armure", "potion"):
        raise ValueError(f"type inconnu : {type_item}")
    if rarete not in RARETES:
        raise ValueError(f"rarete inconnue : {rarete}")
    if type_item == "potion" and sorte not in SORTES_POTION:
        raise ValueError(f"sorte de potion inconnue : {sorte}")
    texte, _ = await texte_item(client, depot, type_item, rarete, theme, sorte, hasard)
    item = {
        "id": uuid.uuid4().hex,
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
        if type_item == "materiau":
            butin.append({"type": "materiau", "matiere": hasard.choice(MATERIAUX), "quantite": hasard.randint(1, 3)})
            continue
        tirage = {"type": type_item, "niveau": niveau, "rarete": hasard.choices(list(RARETES), weights=poids_rarete)[0]}
        if type_item == "potion":
            tirage["sorte"] = hasard.choice(SORTES_POTION)
        butin.append(tirage)
    return butin
