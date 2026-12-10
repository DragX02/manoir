import asyncio
import random

import pytest

from faux_llm import FauxLLM
from manoir_agents import inventaire as inv
from manoir_agents.agents import assets, items
from manoir_agents.depot import Depot
from manoir_agents.schemas import Palette

PALETTE = Palette(principale="#2b0a0a", secondaire="#4a4a55", accent="#b91c1c", sol="#1a1a1a", murs="#3a2f2f")
GOULE = {"nom": "Goule", "type": "monstre", "pieces": [{"forme": "capsule", "taille": [0.3, 1.2, 0], "position": [0, 0.9, 0], "couleur": "#4a4a55"}]}


def lancer(coro):
    return asyncio.run(coro)


def test_asset_reutilise_entre_joueurs():
    depot = Depot("sqlite://")
    faux = FauxLLM([GOULE])
    _, cache1 = lancer(assets.asset_monstre(faux, depot, "Goule", "Manoir de vampires", PALETTE))
    _, cache2 = lancer(assets.asset_monstre(faux, depot, "Goule", "  manoir de VAMPIRES ", PALETTE))
    assert (cache1, cache2) == (False, True)
    assert len(faux.appels) == 1
    assert depot.stats_cache()["assets_utilisations"] == 2


def test_autre_monstre_regenere():
    depot = Depot("sqlite://")
    faux = FauxLLM([GOULE, {**GOULE, "nom": "Spectre"}])
    lancer(assets.asset_monstre(faux, depot, "Goule", "crypte", PALETTE))
    lancer(assets.asset_monstre(faux, depot, "Spectre", "crypte", PALETTE))
    assert len(faux.appels) == 2


def test_textes_items_plafonnes():
    depot = Depot("sqlite://")
    faux = FauxLLM([{"nom": f"Lame {i}", "description": "Froide."} for i in range(items.VARIANTES_MAX)])
    for _ in range(items.VARIANTES_MAX + 10):
        lancer(items.creer_item(faux, depot, "arme", 3, "rare", "crypte", hasard=random.Random(1)))
    assert len(faux.appels) == items.VARIANTES_MAX


def test_inventaire_sauvegarde():
    depot = Depot("sqlite://")
    assert depot.inventaire("j1") == {"objets": [], "matieres": {}}
    contenu = inv.ajouter_matiere(depot.inventaire("j1"), "poudre_d_os", 3)
    depot.sauver_inventaire("j1", contenu)
    assert depot.inventaire("j1")["matieres"] == {"poudre_d_os": 3}
    assert depot.inventaire("j2")["matieres"] == {}


def test_enchanter_consomme_parchemin():
    arme = {"id": "a1", "type": "arme", "niveau": 5, "rarete": "rare", "enchant": 0, "aura": None, "stats": {}}
    contenu = {"objets": [arme], "matieres": {"parchemin_arme": 1}}
    apres, resultat = inv.enchanter_objet(contenu, "a1", random.Random(1))
    assert resultat["enchant"] == 1
    assert apres["matieres"] == {}
    assert apres["objets"][0]["stats"]["degats"] > 0
    with pytest.raises(ValueError):
        inv.enchanter_objet(apres, "a1", random.Random(1))


def test_partie_persistee():
    depot = Depot("sqlite://")
    depot.sauver_partie("p1", "j1", {"carte": {"theme": "crypte"}, "fouillees": []})
    assert depot.lire_partie("p1")["joueur_id"] == "j1"
    with pytest.raises(KeyError):
        depot.lire_partie("inconnue")


def test_oublier_un_joueur_efface_tout_ce_qui_le_concerne():
    depot = Depot("sqlite://")
    depot.sauver_inventaire("j1", {"objets": [{"id": "a"}], "matieres": {}})
    depot.sauver_inventaire("j2", {"objets": [{"id": "b"}], "matieres": {}})
    depot.sauver_partie("p1", "j1", {"carte": {"theme": "crypte"}})
    depot.sauver_partie("p2", "j2", {"carte": {"theme": "crypte"}})
    depot.modifier_campagne("j1", lambda _: ({"saison": 1}, None))
    assert depot.oublier_joueur("j1") == {"parties": 1}
    assert depot.inventaire("j1") == {"objets": [], "matieres": {}}
    assert depot.campagne("j1") is None
    assert [p["id"] for p in depot.lister_parties()] == ["p2"]
    assert depot.inventaire("j2")["objets"] == [{"id": "b"}]
