import hashlib
import json

from django.db import migrations, models


def calculer(apps, schema_editor):
    EnigmeStockee = apps.get_model("game", "EnigmeStockee")
    for enigme in EnigmeStockee.objects.only("id", "type", "donnees").iterator():
        brut = json.dumps(
            {"type": enigme.type, "donnees": enigme.donnees},
            sort_keys=True,
            ensure_ascii=False,
        )
        EnigmeStockee.objects.filter(id=enigme.id).update(
            empreinte=hashlib.sha256(brut.encode()).hexdigest()
        )


class Migration(migrations.Migration):
    dependencies = [
        ("game", "0003_stock_enigmes"),
    ]

    operations = [
        migrations.AddField(
            model_name="enigmestockee",
            name="empreinte",
            field=models.CharField(blank=True, db_index=True, max_length=64),
        ),
        migrations.RunPython(calculer, migrations.RunPython.noop),
    ]
