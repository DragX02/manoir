import time

from django.core.management.base import BaseCommand
from django.db import close_old_connections

from game.enigmes.stock import remplir_un
from game.ia import ErreurIA


class Command(BaseCommand):
    help = "Génère en continu les énigmes dont les parties en cours vont avoir besoin."

    def add_arguments(self, parser):
        parser.add_argument("--une-fois", action="store_true")
        parser.add_argument("--pause", type=float, default=3.0)

    def handle(self, une_fois, pause, **options):
        self.stdout.write("Worker énigmes démarré.")
        while True:
            close_old_connections()
            try:
                enigme = remplir_un()
            except ErreurIA as erreur:
                self.stderr.write(f"Échec ({erreur.categorie}) : {erreur}")
                enigme = None
                time.sleep(pause * 5)
            if enigme:
                self.stdout.write(
                    f"+ {enigme.theme.nom} · niveau {enigme.niveau} · {enigme.type}"
                )
            if une_fois and not enigme:
                return
            if not enigme:
                time.sleep(pause)
