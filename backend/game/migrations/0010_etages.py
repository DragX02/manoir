import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("game", "0009_apparence_emplacements"),
    ]

    operations = [
        migrations.AddField(
            model_name="partiedonjon",
            name="etage",
            field=models.PositiveSmallIntegerField(default=1),
        ),
        migrations.AddField(
            model_name="partiedonjon",
            name="precedente",
            field=models.OneToOneField(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="suivante",
                to="game.partiedonjon",
            ),
        ),
    ]
