import time

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from config.settings import separer_modele
from game.enigmes.catalogue import TYPES_CONNUS
from game.enigmes.stock import PARALLELES_MAX, manquantes, precharger_parallele
from game.models import Theme


class Command(BaseCommand):
    help = (
        "Remplit le stock d'énigmes d'un thème, ou de tous les thèmes, avant une démo."
    )

    def add_arguments(self, parser):
        parser.add_argument("theme", nargs="?")
        parser.add_argument("--tous", action="store_true")
        parser.add_argument("--niveau-min", type=int, default=1)
        parser.add_argument("--niveaux", type=int, default=2)
        parser.add_argument("--par-type", type=int, default=1)
        parser.add_argument("--types", nargs="*", default=TYPES_CONNUS)
        parser.add_argument("--paralleles", type=int, default=1)
        parser.add_argument("--modele")

    def handle(
        self,
        theme,
        tous,
        niveau_min,
        niveaux,
        par_type,
        types,
        paralleles,
        modele,
        **options,
    ):
        if bool(theme) == tous:
            raise CommandError("Donne soit un nom de thème, soit --tous.")
        if not 1 <= paralleles <= PARALLELES_MAX:
            raise CommandError(f"--paralleles doit être entre 1 et {PARALLELES_MAX}.")
        if not 1 <= niveau_min <= niveaux:
            raise CommandError("--niveau-min doit être entre 1 et --niveaux.")
        if tous:
            themes = list(Theme.objects.filter(masque=False).order_by("nom"))
        else:
            themes = list(Theme.objects.filter(nom__iexact=theme)[:1])
            if not themes:
                raise CommandError(f"Aucun thème « {theme} » en base.")
        if modele:
            self.choisir_modele(modele)

        taches = manquantes(themes, types, range(niveau_min, niveaux + 1), par_type)
        self.stdout.write(
            f"{len(taches)} énigmes manquantes, {paralleles} en parallèle, modèle "
            f"{settings.IA_FOURNISSEUR_ENIGME}:{settings.IA_MODELE_ENIGME}."
        )
        debut = time.monotonic()
        bilan = precharger_parallele(taches, paralleles, self.stdout.write)
        minutes, secondes = divmod(round(time.monotonic() - debut), 60)
        self.stdout.write(
            f"Terminé : {bilan['ajoutees']} ajoutées, {bilan['echecs']} échecs, "
            f"durée {minutes} min {secondes} s."
        )
        if bilan["credit"]:
            self.stdout.write("Lot arrêté : le crédit IA est épuisé.")

    def choisir_modele(self, modele):
        fournisseur, nom = separer_modele(modele, "")
        if not fournisseur:
            raise CommandError('--modele attend "openrouter:…" ou "ollama:…".')
        settings.IA_FOURNISSEUR_ENIGME = fournisseur
        settings.IA_MODELE_ENIGME = nom
