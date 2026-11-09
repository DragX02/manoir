from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand, CommandError

from accounts.models import NOM_GROUPE_ADMIN, User


class Command(BaseCommand):
    help = "Donne le rôle administrateur à un utilisateur : uv run python manage.py promouvoir <e-mail>"

    def add_arguments(self, parser):
        parser.add_argument("email", help="Adresse e-mail du compte à promouvoir")

    def handle(self, *args, email, **options):
        try:
            user = User.objects.get(email=email.strip().lower())
        except User.DoesNotExist:
            raise CommandError(f"Aucun compte avec l'adresse {email}.")

        # Le rôle administrateur = appartenir au groupe « admin ».
        groupe, _ = Group.objects.get_or_create(name=NOM_GROUPE_ADMIN)
        user.groups.add(groupe)
        # Django exige ces deux droits pour entrer dans son interface d'administration.
        user.is_staff = True
        user.is_superuser = True
        user.save(update_fields=["is_staff", "is_superuser"])

        self.stdout.write(
            self.style.SUCCESS(f"{user.email} est maintenant administrateur.")
        )
