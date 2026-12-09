import asyncio
import itertools
import json

import pytest

from manoir_agents import server
from manoir_agents.depot import Depot

CARTE = {"theme": "crypte", "salles": []}


class LLMLent:
    def __init__(self):
        self.numeros = itertools.count()

    async def completer(self, systeme, utilisateur, schema=None):
        await asyncio.sleep(0.01)
        return json.dumps({"nom": f"Objet {next(self.numeros)}", "description": "Froid."})


@pytest.fixture
def serveur(monkeypatch):
    depot = Depot("sqlite://")
    monkeypatch.setattr(server, "depot", depot)
    monkeypatch.setattr(server, "client", LLMLent())
    depot.sauver_partie("p1", "j1", {"carte": CARTE, "quete": {}, "classe": "mage", "fouillees": []})
    return depot


def compter(contenu):
    return len(contenu["objets"]) + sum(contenu["matieres"].values())


def test_butins_simultanes_tous_gardes(serveur):
    async def scenario():
        return await asyncio.gather(*[server.butin("p1", source, 1) for source in ("sous_boss", "sous_boss", "sous_boss", "boss")])

    resultats = asyncio.run(scenario())
    attendus = sum(compter(server.ajouter_butin({"objets": [], "matieres": {}}, r["butin"])) for r in resultats)
    assert compter(serveur.inventaire("j1")) == attendus
    assert attendus >= 14


def test_potion_bue_pendant_un_butin_ne_revient_pas(serveur):
    serveur.sauver_inventaire("j1", {"objets": [{"id": "fiole", "type": "potion", "sorte": "vie", "stats": {"soin": 40}}], "matieres": {}})

    async def scenario():
        butin = asyncio.create_task(server.butin("p1", "boss", 1))
        await asyncio.sleep(0.005)
        await server.utiliser_potion("j1", "fiole")
        return await butin

    asyncio.run(scenario())
    assert all(o["id"] != "fiole" for o in serveur.inventaire("j1")["objets"])


def test_echec_ne_modifie_rien(serveur):
    serveur.sauver_inventaire("j1", {"objets": [], "matieres": {"encre_de_sang": 1}})
    assert "erreur" in asyncio.run(server.utiliser_potion("j1", "absente"))
    assert serveur.inventaire("j1") == {"objets": [], "matieres": {"encre_de_sang": 1}}


def test_depart_donne_une_seule_fois(serveur):
    async def scenario():
        return await asyncio.gather(server.donner_depart("j2", "mage"), server.donner_depart("j2", "mage"))

    asyncio.run(scenario())
    assert sum(1 for o in serveur.inventaire("j2")["objets"] if o.get("depart")) == 5
