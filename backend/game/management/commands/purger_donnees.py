from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from game.models import AppelIA, DemandeBloquee

DUREE_JOURNAL_IA = timedelta(days=365)
DUREE_DEMANDES_REFUSEES = timedelta(days=90)


def purger(maintenant=None):
    maintenant = maintenant or timezone.now()
    appels, _ = AppelIA.objects.filter(
        cree_le__lt=maintenant - DUREE_JOURNAL_IA
    ).delete()
    demandes, _ = DemandeBloquee.objects.filter(
        cree_le__lt=maintenant - DUREE_DEMANDES_REFUSEES
    ).delete()
    return appels, demandes


class Command(BaseCommand):
    help = "Efface le journal des appels IA de plus de 12 mois et les demandes refusées de plus de 90 jours."

    def handle(self, *args, **options):
        appels, demandes = purger()
        self.stdout.write(
            f"{appels} appels IA et {demandes} demandes refusées effacés."
        )
