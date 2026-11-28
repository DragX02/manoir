import threading
from io import StringIO

import pytest
from django.conf import settings as reglages
from django.core.management import CommandError, call_command

from game import ia
from game.enigmes import habillage, stock
from game.models import EnigmeStockee, Theme

pytestmark = pytest.mark.django_db(transaction=True)

TYPES = ["suite", "balance"]


class FausseIA:
    def __init__(self):
        self.verrou = threading.Lock()
        self.appels = 0
        self.pannes = {}
        self.credit = False

    def habiller(self, enigme, theme, numero, utilisateur=None, **options):
        with self.verrou:
            self.appels += 1
            cle = (theme.nom, enigme.type, enigme.niveau)
            if self.credit:
                raise ia.ErreurIA("credit")
            if self.pannes.get(cle, 0):
                self.pannes[cle] -= 1
                raise ia.ErreurIA("panne")
        return {
            "titre": f"Énigme {numero}",
            "mise_en_scene": f"Dans {theme.nom}, quelque chose attend.",
            "noms": [f"Nom {i}" for i in range(enigme.noms)],
            "indices": ["Vague.", "Plus précis.", "Très précis."],
            "texte_succes": "Le verrou cède.",
        }


@pytest.fixture
def fausse_ia(monkeypatch):
    fausse = FausseIA()
    monkeypatch.setattr(habillage, "habiller", fausse.habiller)
    monkeypatch.setattr(stock, "PAUSE_ESSAI", 0)
    return fausse


def creer_theme(nom, masque=False):
    return Theme.objects.create(
        nom=nom,
        accroche="Une accroche assez longue.",
        description="x" * 40,
        ambiance="y" * 20,
        lieux=["Ossuaire", "Chapelle", "Caveau"],
        antagoniste="Comtesse Ysolde",
        masque=masque,
    )


@pytest.fixture
def themes():
    return [creer_theme("La Crypte"), creer_theme("Les Serres")]


def lancer(*arguments, **options):
    sortie = StringIO()
    call_command("precharger_enigmes", *arguments, stdout=sortie, **options)
    return sortie.getvalue()


def test_parallele_remplit_tout_sans_doublon(themes, fausse_ia):
    creer_theme("Le Grenier", masque=True)
    sortie = lancer(tous=True, niveaux=3, types=TYPES, paralleles=4)
    combinaisons = list(
        EnigmeStockee.objects.values_list("theme__nom", "type", "niveau")
    )
    assert len(combinaisons) == 2 * 2 * 3
    assert len(set(combinaisons)) == len(combinaisons)
    assert not EnigmeStockee.objects.filter(theme__nom="Le Grenier").exists()
    for theme in themes:
        empreintes = list(theme.enigmes.values_list("empreinte", flat=True))
        assert len(set(empreintes)) == len(empreintes)
    assert "Terminé : 12 ajoutées, 0 échecs" in sortie
    assert sortie.count("+ niveau") == 12


def test_reprise_sans_refaire_l_existant(themes, fausse_ia):
    stock.precharger(themes[0], TYPES, range(1, 3), 1)
    retiree = EnigmeStockee.objects.first()
    retiree.retiree = True
    retiree.save()
    appels = fausse_ia.appels
    sortie = lancer(tous=True, niveaux=2, types=TYPES, paralleles=3)
    assert fausse_ia.appels - appels == 1 + 4
    assert "5 énigmes manquantes" in sortie
    assert EnigmeStockee.objects.filter(retiree=False).count() == 8
    assert "0 énigmes manquantes" in lancer(tous=True, niveaux=2, types=TYPES)


def test_ordre_par_niveau_puis_theme_puis_type(themes):
    taches = stock.manquantes(reversed(themes), ["balance", "suite"], range(1, 3), 1)
    assert [(t.nom, type_, niveau) for t, type_, niveau in taches] == [
        ("La Crypte", "suite", 1),
        ("La Crypte", "balance", 1),
        ("Les Serres", "suite", 1),
        ("Les Serres", "balance", 1),
        ("La Crypte", "suite", 2),
        ("La Crypte", "balance", 2),
        ("Les Serres", "suite", 2),
        ("Les Serres", "balance", 2),
    ]


def test_niveau_min(themes, fausse_ia):
    lancer("La Crypte", niveau_min=2, niveaux=3, types=["suite"])
    assert sorted(EnigmeStockee.objects.values_list("niveau", flat=True)) == [2, 3]


def test_reessaie_puis_echec_isole_sans_arreter_le_lot(themes, fausse_ia):
    fausse_ia.pannes[("La Crypte", "suite", 1)] = 2
    fausse_ia.pannes[("Les Serres", "balance", 1)] = 99
    sortie = lancer(tous=True, niveaux=2, types=TYPES, paralleles=4)
    assert "! échec niveau 1 · Les Serres · balance : panne" in sortie
    assert "Terminé : 7 ajoutées, 1 échecs" in sortie
    assert (
        EnigmeStockee.objects.filter(theme__nom="La Crypte", type="suite").count() == 2
    )
    assert (
        fausse_ia.pannes[("Les Serres", "balance", 1)]
        == 99 - stock.ESSAIS_PRECHARGEMENT
    )


def test_arret_sur_credit(themes, fausse_ia):
    fausse_ia.credit = True
    sortie = lancer(tous=True, niveaux=2, types=TYPES)
    assert fausse_ia.appels == 1
    assert not EnigmeStockee.objects.exists()
    assert "Terminé : 0 ajoutées, 1 échecs" in sortie
    assert "crédit IA est épuisé" in sortie


def test_option_modele(themes, fausse_ia, settings):
    settings.IA_FOURNISSEUR_ENIGME = "ollama"
    settings.IA_MODELE_ENIGME = "ministral-3:latest"
    sortie = lancer("la crypte", niveaux=1, types=["suite"], modele="openrouter:x/y")
    assert reglages.IA_FOURNISSEUR_ENIGME == "openrouter"
    assert reglages.IA_MODELE_ENIGME == "x/y"
    assert EnigmeStockee.objects.get().modele == "x/y"
    assert "modèle openrouter:x/y" in sortie


def test_option_modele_sans_fournisseur_refusee(themes, fausse_ia, settings):
    settings.IA_MODELE_ENIGME = "ministral-3:latest"
    with pytest.raises(CommandError):
        lancer("La Crypte", modele="deepseek")
    assert reglages.IA_MODELE_ENIGME == "ministral-3:latest"


@pytest.mark.parametrize(
    ("arguments", "options"),
    [
        ((), {}),
        (("La Crypte",), {"tous": True}),
        (("Inconnu",), {}),
        (("La Crypte",), {"paralleles": 0}),
        (("La Crypte",), {"paralleles": 17}),
        (("La Crypte",), {"niveau_min": 3, "niveaux": 2}),
    ],
)
def test_arguments_invalides(themes, fausse_ia, arguments, options):
    with pytest.raises(CommandError):
        lancer(*arguments, **options)
    assert not EnigmeStockee.objects.exists()
