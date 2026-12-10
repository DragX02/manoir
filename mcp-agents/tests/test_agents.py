import asyncio

from faux_llm import FauxLLM
from manoir_agents.agents import assets, carte, items, quete
from manoir_agents.carte import generer_labyrinthe
from manoir_agents.depot import Depot
from manoir_agents.schemas import Palette

PALETTE = {"principale": "#2b0a0a", "secondaire": "#4a4a55", "accent": "#b91c1c", "sol": "#1a1a1a", "murs": "#3a2f2f"}


def lancer(coro):
    return asyncio.run(coro)


def ambiance_pour(salles):
    return {"palette": PALETTE, "salles": [{"id": s, "nom": f"Salle {s}", "description": "Froide."} for s in salles]}


def test_carte_et_quete():
    ids = [s["id"] for s in generer_labyrinthe(9, 9, 42)["salles"]]
    faux = FauxLLM([
        ambiance_pour(ids),
        {
            "titre": "La nuit rouge",
            "intro": "Le manoir s'eveille.",
            "indices": [
                {"salle_id": "s1", "sous_boss": "Goule", "texte": "Le premier mot est sang.", "item_cle": "Calice", "dilemme": "Le gardien supplie a genoux.", "option_a": "L'epargner", "option_b": "Prendre son pouvoir", "suite_a": "Il s'enfuit dans le noir.", "suite_b": "Sa force coule en toi."},
                {"salle_id": "s2", "sous_boss": "Spectre", "texte": "Le second est lune.", "item_cle": "Miroir", "dilemme": "Le gardien supplie a genoux.", "option_a": "L'epargner", "option_b": "Prendre son pouvoir", "suite_a": "Il s'enfuit dans le noir.", "suite_b": "Sa force coule en toi."},
                {"salle_id": "s3", "sous_boss": "Chauve-souris", "texte": "Assemble-les.", "item_cle": "Clef", "dilemme": "Le gardien supplie a genoux.", "option_a": "L'epargner", "option_b": "Prendre son pouvoir", "suite_a": "Il s'enfuit dans le noir.", "suite_b": "Sa force coule en toi."},
            ],
            "boss": "Comte Vrael",
            "enigme": "Quelle lune se leve ce soir ?",
            "reponse": "Lune de Sang",
            "avancee": "Le comte cache un secret de famille.",
        },
    ])
    la_carte = lancer(carte.creer_carte(faux, "manoir de vampires", 42))
    assert la_carte["palette"]["accent"] == "#b91c1c"
    assert "<joueur>manoir de vampires</joueur>" in faux.appels[0][1]
    la_quete = lancer(quete.creer_quete(faux, la_carte))
    assert "reponse" not in quete.version_joueur(la_quete)
    assert quete.verifier_sortie(la_quete, reponse="  lune de SANG ")
    assert not quete.verifier_sortie(la_quete, reponse="soleil")
    assert quete.verifier_sortie(la_quete, items_deposes=["calice", "Miroir", "clef"])
    assert not quete.verifier_sortie(la_quete, items_deposes=["calice"])


def depot():
    return Depot("sqlite://")


def test_item_stats_par_le_code():
    faux = FauxLLM([{"nom": "Lame du crepuscule", "description": "Elle boit la lumiere."}])
    item = lancer(items.creer_item(faux, depot(), "arme", 10, "epique", "vampires", enchant=8))
    assert item["aura"]["nom"] == "violet"
    assert item["stats"]["degats"] > 0


def test_asset_reessaie_si_invalide():
    bon = {"nom": "Goule", "type": "monstre", "pieces": [{"forme": "capsule", "taille": [0.3, 1.2, 0], "position": [0, 0.9, 0], "couleur": "#4a4a55"}]}
    faux = FauxLLM(["pas du json", bon])
    monstre, depuis_cache = lancer(assets.asset_monstre(faux, depot(), "Goule", "vampires", Palette(**PALETTE)))
    assert not depuis_cache
    assert monstre.pieces[0].forme == "capsule"
    assert len(faux.appels) == 2


def test_butin_deterministe():
    assert items.tirer_butin(5, "boss", 3) == items.tirer_butin(5, "boss", 3)
    assert len(items.tirer_butin(5, "sous_boss", 3)) == 3
    for tirage in items.tirer_butin(5, "boss", 11):
        if tirage["type"] == "materiau":
            assert not tirage["matiere"].startswith("etoffe")
