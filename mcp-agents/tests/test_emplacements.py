import asyncio
import random

import pytest

from faux_llm import FauxLLM
from manoir_agents import inventaire as inv
from manoir_agents.agents import items
from manoir_agents.depot import Depot
from manoir_agents.regles import CLASSES, EMPLACEMENTS, stats_armure


def depot():
    return Depot("sqlite:///:memory:")


def test_une_armure_a_un_emplacement():
    faux = FauxLLM([{"nom": "Heaume noir", "description": "Froid."}])
    item = asyncio.run(items.creer_item(faux, depot(), "armure", 5, "rare", "vampires", emplacement="tete", hasard=random.Random(1)))
    assert item["emplacement"] == "tete"
    assert item["stats"]["armure"] == stats_armure(5, "rare", 0, "tete")["armure"]
    assert "armure (tete)" in faux.appels[0][1]


def test_emplacement_tire_au_hasard_si_absent():
    faux = FauxLLM([{"nom": "Plastron", "description": "Lourd."}])
    item = asyncio.run(items.creer_item(faux, depot(), "armure", 2, "commun", "vampires", hasard=random.Random(3)))
    assert item["emplacement"] in EMPLACEMENTS


def test_emplacement_inconnu_refuse():
    with pytest.raises(ValueError):
        asyncio.run(items.creer_item(FauxLLM([]), depot(), "armure", 2, "commun", "vampires", emplacement="queue"))


def test_arme_sans_emplacement():
    faux = FauxLLM([{"nom": "Lame", "description": "Fine."}])
    item = asyncio.run(items.creer_item(faux, depot(), "arme", 2, "commun", "vampires", emplacement="tete"))
    assert "emplacement" not in item


def test_un_set_complet_vaut_l_ancienne_armure():
    total = sum(stats_armure(20, "epique", 0, e)["armure"] for e in EMPLACEMENTS)
    ancienne = stats_armure(20, "epique", 0)["armure"]
    assert abs(total - ancienne) <= len(EMPLACEMENTS)


def test_butin_donne_un_emplacement_aux_armures():
    tirages = [t for g in range(40) for t in items.tirer_butin(3, "boss", g) if t["type"] == "armure"]
    assert tirages
    assert all(t["emplacement"] in EMPLACEMENTS for t in tirages)


@pytest.mark.parametrize("classe", CLASSES)
def test_equipement_de_depart(classe):
    objets = items.equipement_depart(classe)
    armes = [o for o in objets if o["type"] == "arme"]
    armures = [o for o in objets if o["type"] == "armure"]
    assert len(armes) == 1
    assert {o["emplacement"] for o in armures} <= set(EMPLACEMENTS)
    assert {"torse", "mains", "jambes", "pieds"} <= {o["emplacement"] for o in armures}
    assert all(o["depart"] and o["modele"] == f"depart_{classe}" for o in armures)


def test_equipement_de_depart_classe_inconnue():
    with pytest.raises(ValueError):
        items.equipement_depart("pirate")


def test_enchanter_garde_l_emplacement():
    objet = items.equipement_depart("guerrier")[0]
    contenu = {"objets": [objet], "matieres": {"parchemin_armure": 1}}
    nouveau, _ = inv.enchanter_objet(contenu, objet["id"], random.Random(0))
    piece = nouveau["objets"][0]
    assert piece["emplacement"] == objet["emplacement"]
    assert piece["stats"]["armure"] == stats_armure(1, "commun", piece["enchant"], objet["emplacement"])["armure"]
