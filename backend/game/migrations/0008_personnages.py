import django.db.models.deletion
import django.db.models.functions.text
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


def remplir_personnages(apps, schema_editor):
    ProfilDonjon = apps.get_model("game", "ProfilDonjon")
    for profil in ProfilDonjon.objects.all():
        profil.pseudo = f"Heros{profil.id}"
        profil.cle_agents = str(profil.joueur_id)
        profil.intro_vue = True
        profil.save(update_fields=["pseudo", "cle_agents", "intro_vue"])


class Migration(migrations.Migration):
    dependencies = [
        ("game", "0007_donjon"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AlterField(
            model_name="profildonjon",
            name="joueur",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="personnages",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddField(
            model_name="profildonjon",
            name="pseudo",
            field=models.CharField(default="", max_length=20),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name="profildonjon",
            name="cle_agents",
            field=models.CharField(max_length=40, null=True),
        ),
        migrations.AddField(
            model_name="profildonjon",
            name="intro_vue",
            field=models.BooleanField(default=False, verbose_name="cinématique vue"),
        ),
        migrations.AddField(
            model_name="profildonjon",
            name="cree_le",
            field=models.DateTimeField(
                auto_now_add=True, default=django.utils.timezone.now
            ),
            preserve_default=False,
        ),
        migrations.RunPython(remplir_personnages, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="profildonjon",
            name="cle_agents",
            field=models.CharField(max_length=40, unique=True),
        ),
        migrations.AlterModelOptions(
            name="profildonjon",
            options={
                "ordering": ["cree_le"],
                "verbose_name": "personnage",
                "verbose_name_plural": "personnages",
            },
        ),
        migrations.AddConstraint(
            model_name="profildonjon",
            constraint=models.UniqueConstraint(
                django.db.models.functions.text.Lower("pseudo"),
                name="personnage_pseudo_unique_sans_casse",
            ),
        ),
        migrations.AddField(
            model_name="partiedonjon",
            name="personnage",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="parties",
                to="game.profildonjon",
            ),
        ),
    ]
