from datetime import timedelta

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from accounts.models import User
from game.models import AppelIA, DemandeBloquee

pytestmark = pytest.mark.django_db


@pytest.fixture
def developpement(settings):
    settings.DEBUG = True
    settings.IA_QUOTA_JOUR = 30


def donnees_reelles():
    joueur = User.objects.create_user("vrai@example.com", "Vrai", "mot-de-passe-42")
    AppelIA.objects.create(utilisateur=joueur, usage="enigme", modele="deepseek/x")
    DemandeBloquee.objects.create(
        utilisateur=joueur, source="guide", raison="triche", texte="vraie demande"
    )


def compter():
    return (
        User.objects.count(),
        AppelIA.objects.count(),
        DemandeBloquee.objects.count(),
    )


@pytest.mark.parametrize("options", [[], ["--supprimer"]])
def test_refus_sans_debug(settings, options):
    settings.DEBUG = False
    donnees_reelles()
    with pytest.raises(CommandError, match="DEBUG"):
        call_command("donnees_demo_ia", *options)
    assert compter() == (1, 1, 1)


@pytest.mark.parametrize("options", [[], ["--supprimer"]])
def test_refus_sur_une_base_distante(developpement, settings, monkeypatch, options):
    monkeypatch.setitem(settings.DATABASES["default"], "HOST", "postgres-prod")
    with pytest.raises(CommandError, match="locale"):
        call_command("donnees_demo_ia", *options)
    assert compter() == (0, 0, 0)


def test_creation_sur_quatorze_jours(developpement):
    call_command("donnees_demo_ia")
    maintenant = timezone.now()
    dates = list(AppelIA.objects.values_list("cree_le", flat=True))

    assert maintenant - timedelta(days=15) < min(dates)
    assert min(dates) < maintenant - timedelta(days=13)
    assert max(dates) <= maintenant
    assert not AppelIA.objects.exclude(modele__startswith="demo/").exists()
    assert AppelIA.objects.filter(succes=False).exists()
    assert DemandeBloquee.objects.count() == 16
    assert not any(u.has_usable_password() for u in User.objects.all())


def test_relance_sans_doublons(developpement):
    call_command("donnees_demo_ia")
    premier = compter()
    call_command("donnees_demo_ia")
    assert compter() == premier


def test_suppression_preserve_les_vraies_donnees(developpement):
    donnees_reelles()
    call_command("donnees_demo_ia")
    call_command("donnees_demo_ia", "--supprimer")
    assert compter() == (1, 1, 1)
