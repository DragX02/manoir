from django.conf import settings
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError

from accounts.models import NOM_GROUPE_ADMIN, User

# Comptes administrateurs de développement : à ne jamais créer en production.
MOT_DE_PASSE_DEV = "test1234"
COMPTES_ADMIN_DEV = [
    {"email": "admin@manoir.com", "pseudo": "admin"},
    {"email": "admin2@manoir.com", "pseudo": "admin2"},
]


class Command(BaseCommand):
    help = (
        "Crée (ou remet à zéro) les comptes administrateurs de développement : "
        "uv run python manage.py comptes_admin_dev"
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--force",
            action="store_true",
            help="Autorise la commande même si DEBUG est faux.",
        )

    def handle(self, *args, force=False, **options):
        if not settings.DEBUG and not force:
            raise CommandError(
                "DEBUG est faux : ces comptes au mot de passe connu sont réservés au "
                "développement. Ajoute --force si tu sais ce que tu fais."
            )

        groupe, _ = Group.objects.get_or_create(name=NOM_GROUPE_ADMIN)
        for compte in COMPTES_ADMIN_DEV:
            user, cree = User.objects.get_or_create(
                email=compte["email"], defaults={"pseudo": compte["pseudo"]}
            )
            # Relancer la commande remet le mot de passe et les droits à leur valeur connue.
            user.set_password(MOT_DE_PASSE_DEV)
            user.is_active = True
            user.is_staff = True
            user.is_superuser = True
            user.save()
            user.groups.add(groupe)

            action = "créé" if cree else "mis à jour"
            self.stdout.write(self.style.SUCCESS(f"{user.email} {action} (administrateur)."))
