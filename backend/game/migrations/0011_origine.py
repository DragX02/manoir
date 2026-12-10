from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("game", "0010_etages"),
    ]

    operations = [
        migrations.AddField(
            model_name="profildonjon",
            name="origine",
            field=models.CharField(default="egare", max_length=12),
        ),
    ]
