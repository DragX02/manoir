import asyncio

from faux_llm import FauxLLM
from manoir_agents import skills
from manoir_agents.agents import assets, carte, items, quete
from manoir_agents.llm import generer
from manoir_agents.schemas import TexteItem

NOMS = {"regles-communes", "assets", "items", "carte", "quete", "scenariste", "solveur"}


def test_tous_les_skills_sont_lisibles():
    assert {s["nom"] for s in skills.lister()} == NOMS
    for nom in NOMS:
        assert len(skills.charger(nom)) > 100
        assert not skills.charger(nom).startswith("---")


def test_chaque_agent_utilise_son_skill():
    assert assets.ROLE == skills.charger("assets")
    assert items.ROLE == skills.charger("items")
    assert carte.ROLE == skills.charger("carte")
    assert quete.ROLE == skills.charger("quete")


def test_le_systeme_contient_les_regles_communes_et_le_role():
    faux = FauxLLM([{"nom": "Dague rouillee", "description": "Elle a deja servi."}])
    asyncio.run(generer(faux, items.ROLE, "Objet : arme", TexteItem))
    systeme, _ = faux.appels[0]
    assert skills.charger("regles-communes") in systeme
    assert skills.charger("items") in systeme
    assert "<joueur>" in systeme
