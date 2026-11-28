import pytest

from manoir_agents.carte import distances, generer_labyrinthe
from manoir_agents.regles import aura_pour_enchant, stats_arme


def test_auras():
    assert aura_pour_enchant(3) is None
    assert aura_pour_enchant(5)["nom"] == "bleu"
    assert aura_pour_enchant(8)["nom"] == "violet"
    assert aura_pour_enchant(11)["nom"] == "rouge"
    assert aura_pour_enchant(14)["nom"] == "orange"
    assert aura_pour_enchant(17)["nom"] == "jaune"
    assert aura_pour_enchant(19)["nom"] == "blanc"
    assert aura_pour_enchant(20)["unique"] is True
    with pytest.raises(ValueError):
        aura_pour_enchant(21)


def test_enchant_augmente_degats():
    assert stats_arme(5, "rare", 10)["degats"] > stats_arme(5, "rare", 0)["degats"]


def test_carte_deterministe_et_connexe():
    a = generer_labyrinthe(9, 9, 42)
    b = generer_labyrinthe(9, 9, 42)
    assert a == b
    assert len(distances(a["cellules"])) == 81
    roles = [s["role"] for s in a["salles"]]
    assert roles.count("sous_boss") == 3
    assert roles.count("boss") == 1


def test_boss_le_plus_loin():
    c = generer_labyrinthe(9, 9, 7)
    dist = distances(c["cellules"])
    boss = next(s for s in c["salles"] if s["role"] == "boss")
    assert dist[(boss["x"], boss["y"])] == max(dist.values())
