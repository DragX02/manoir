import random

import pytest

from manoir_agents.agents.quete import fouiller_cache
from manoir_agents.carte import generer_labyrinthe
from manoir_agents.regles import ETOFFES, chance_enchant, fabriquer, tenter_enchant


class Toujours:
    def __init__(self, valeur):
        self.valeur = valeur

    def random(self):
        return self.valeur


def test_garanti_jusqu_a_5():
    for niveau in range(5):
        resultat = tenter_enchant("arme", niveau, Toujours(0.9999))
        assert resultat["reussi"] and resultat["enchant"] == niveau + 1


def test_chances_baissent():
    chances = [chance_enchant(n) for n in range(6, 21)]
    assert chances == sorted(chances, reverse=True)
    assert all(c < 1 for c in chances)


def test_echec_retombe_a_zero():
    resultat = tenter_enchant("armure", 12, Toujours(0.9999))
    assert not resultat["reussi"]
    assert resultat["enchant"] == 0
    assert resultat["aura"] is None
    assert resultat["parchemin_consomme"] == "parchemin_armure"


def test_reussite_donne_aura():
    resultat = tenter_enchant("arme", 6, Toujours(0.0))
    assert resultat["enchant"] == 7
    assert resultat["aura"]["nom"] == "violet"


def test_limites():
    with pytest.raises(ValueError):
        tenter_enchant("arme", 20, random.Random(1))
    with pytest.raises(ValueError):
        tenter_enchant("potion", 1, random.Random(1))


def test_fabriquer_parchemin():
    inventaire = {"etoffe_runique": 1, "poudre_d_os": 4, "encre_de_sang": 1}
    apres = fabriquer("parchemin_arme", inventaire)
    assert apres == {"poudre_d_os": 1, "parchemin_arme": 1}
    with pytest.raises(ValueError):
        fabriquer("parchemin_arme", {"poudre_d_os": 3, "encre_de_sang": 1})


def test_etoffes_seulement_dans_les_caches():
    carte = generer_labyrinthe(9, 9, 42)
    caches = [s for s in carte["salles"] if s["role"] == "cache"]
    assert caches and all(s["etoffe"] in ETOFFES for s in caches)
    fouillees = set()
    premiere = fouiller_cache(carte, caches[0]["id"], fouillees)
    assert premiere["etoffe"] in ETOFFES
    assert fouiller_cache(carte, caches[0]["id"], fouillees) == {"vide": True}
    assert fouiller_cache(carte, "boss", fouillees) is None
