from django.db import migrations, models


def armure_vers_torse(apps, schema_editor):
    ProfilDonjon = apps.get_model("game", "ProfilDonjon")
    for profil in ProfilDonjon.objects.all():
        equipement = dict(profil.equipement or {})
        if "armure" not in equipement:
            continue
        armure = equipement.pop("armure")
        equipement.setdefault("torse", armure)
        profil.equipement = equipement
        profil.save(update_fields=["equipement"])


def torse_vers_armure(apps, schema_editor):
    ProfilDonjon = apps.get_model("game", "ProfilDonjon")
    for profil in ProfilDonjon.objects.all():
        equipement = dict(profil.equipement or {})
        if "torse" not in equipement:
            continue
        equipement["armure"] = equipement["torse"]
        for emplacement in ("tete", "torse", "mains", "jambes", "pieds"):
            equipement.pop(emplacement, None)
        profil.equipement = equipement
        profil.save(update_fields=["equipement"])


class Migration(migrations.Migration):
    dependencies = [
        ("game", "0008_personnages"),
    ]

    operations = [
        migrations.AddField(
            model_name="profildonjon",
            name="apparence",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.RunPython(armure_vers_torse, torse_vers_armure),
    ]
