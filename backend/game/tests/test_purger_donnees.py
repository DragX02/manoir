from datetime import timedelta
from io import StringIO

import pytest
from django.core.management import call_command
from django.utils import timezone

from game.models import AppelIA, DemandeBloquee

pytestmark = pytest.mark.django_db


def vieillir(objet, jours):
    type(objet).objects.filter(pk=objet.pk).update(
        cree_le=timezone.now() - timedelta(days=jours)
    )


def test_efface_le_journal_ia_de_plus_de_douze_mois():
    ancien = AppelIA.objects.create(usage="theme", modele="m")
    recent = AppelIA.objects.create(usage="theme", modele="m")
    vieillir(ancien, 366)
    vieillir(recent, 300)
    call_command("purger_donnees", stdout=StringIO())
    assert list(AppelIA.objects.values_list("pk", flat=True)) == [recent.pk]


def test_efface_les_demandes_refusees_de_plus_de_90_jours():
    ancienne = DemandeBloquee.objects.create(
        source="guide", texte="x", raison="injection"
    )
    recente = DemandeBloquee.objects.create(
        source="guide", texte="y", raison="injection"
    )
    vieillir(ancienne, 91)
    vieillir(recente, 30)
    call_command("purger_donnees", stdout=StringIO())
    assert list(DemandeBloquee.objects.values_list("pk", flat=True)) == [recente.pk]
