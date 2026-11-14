import random

import pytest

from game.enigmes.mecaniques import MECANIQUES, generer, points, verifier

GRAINES = range(40)
NIVEAUX = (1, 3, 5, 7, 10)


@pytest.mark.parametrize("type_enigme", sorted(MECANIQUES))
def test_solution_acceptee_et_reponse_vide_refusee(type_enigme):
    for niveau in NIVEAUX:
        for graine in GRAINES:
            e = generer(type_enigme, niveau, graine)
            assert verifier(e, e.solution), (type_enigme, niveau, graine)
            assert not verifier(e, {}), (type_enigme, niveau, graine)


@pytest.mark.parametrize("type_enigme", sorted(MECANIQUES))
def test_reponses_aleatoires_refusees(type_enigme):
    rnd = random.Random(0)
    acceptees = 0
    essais = 0
    for graine in range(30):
        e = generer(type_enigme, 4, graine)
        for _ in range(5):
            essais += 1
            faux = {}
            for cle, valeur in e.solution.items():
                if isinstance(valeur, list) and valeur and isinstance(valeur[0], str):
                    faux[cle] = [rnd.choice(["/", "\\"]) for _ in valeur]
                elif isinstance(valeur, list):
                    faux[cle] = [rnd.randint(0, 3) for _ in valeur]
                elif isinstance(valeur, str):
                    faux[cle] = "".join(str(rnd.randint(0, 9)) for _ in valeur)
                else:
                    faux[cle] = valeur + rnd.randint(1, 9)
            acceptees += verifier(e, faux)
    assert acceptees / essais < 0.35


@pytest.mark.parametrize("type_enigme", sorted(MECANIQUES))
def test_meme_graine_meme_enigme(type_enigme):
    a, b = generer(type_enigme, 5, 123), generer(type_enigme, 5, 123)
    assert a.public == b.public and a.solution == b.solution


def test_reponses_malformees_sans_exception():
    for type_enigme in MECANIQUES:
        e = generer(type_enigme, 3, 1)
        for mauvais in (
            {"code": None},
            {"cases": "x"},
            {"coups": [999]},
            {"choix": [-1]},
            {"etats": [1]},
            {"appuis": [99]},
            {"rotations": [1]},
            {"sens": ["x"]},
            {"porte": "a"},
            {"valeur": "abc"},
        ):
            assert verifier(e, mauvais) is False


def test_points_baissent_avec_les_indices():
    e = generer("suite", 3, 1)
    assert points(e, 0) > points(e, 1) > points(e, 2) >= points(e, 5) > 0


def test_difficulte_augmente():
    petit = generer("lights_out", 1, 1).public["taille"]
    grand = generer("lights_out", 10, 1).public["taille"]
    assert grand > petit
    assert len(generer("code_deduit", 10, 2).solution["code"]) == 4
