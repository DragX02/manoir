from django.core.management.base import BaseCommand, CommandError

from game.enigmes.catalogue import TYPES_CONNUS
from game.enigmes.stock import precharger
from game.models import Theme


class Command(BaseCommand):
    help = "Remplit le stock d'énigmes d'un thème avant une démo."

    def add_arguments(self, parser):
        parser.add_argument("theme")
        parser.add_argument("--niveaux", type=int, default=2)
        parser.add_argument("--par-type", type=int, default=1)
        parser.add_argument("--types", nargs="*", default=TYPES_CONNUS)

    def handle(self, theme, niveaux, par_type, types, **options):
        trouve = Theme.objects.filter(nom__iexact=theme).first()
        if not trouve:
            raise CommandError(f"Aucun thème « {theme} » en base.")
        faites = precharger(trouve, types, range(1, niveaux + 1), par_type)
        self.stdout.write(f"{faites} énigmes ajoutées au thème « {trouve.nom} ».")
