from django.db import migrations

NOM_GROUPE_ADMIN = "admin"


def creer_groupe_admin(apps, schema_editor):
    # Dans une migration, on récupère les modèles par `apps.get_model` (état de la migration)
    # et non par import direct, pour que la migration reste valable si les modèles changent.
    Group = apps.get_model("auth", "Group")
    Group.objects.get_or_create(name=NOM_GROUPE_ADMIN)


def supprimer_groupe_admin(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    Group.objects.filter(name=NOM_GROUPE_ADMIN).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(creer_groupe_admin, supprimer_groupe_admin),
    ]
