import pytest

from manoir_agents.inventaire import retirer_potion


def inventaire():
    return {
        "objets": [
            {"id": "p1", "type": "potion", "sorte": "vie", "stats": {"soin": 55}},
            {"id": "a1", "type": "arme", "stats": {"degats": 11}},
        ],
        "matieres": {"cuir_tanne": 2},
    }


def test_potion_retiree():
    contenu, potion = retirer_potion(inventaire(), "p1")
    assert potion["stats"] == {"soin": 55}
    assert [o["id"] for o in contenu["objets"]] == ["a1"]
    assert contenu["matieres"] == {"cuir_tanne": 2}


def test_arme_refusee():
    with pytest.raises(ValueError):
        retirer_potion(inventaire(), "a1")


def test_objet_inconnu():
    with pytest.raises(ValueError):
        retirer_potion(inventaire(), "zz")
