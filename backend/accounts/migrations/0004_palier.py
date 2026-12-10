from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0003_email_verifie"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="palier",
            field=models.CharField(
                choices=[
                    ("gratuit", "Gratuit"),
                    ("aventurier", "Aventurier"),
                    ("legende", "Légende"),
                ],
                default="gratuit",
                max_length=12,
            ),
        ),
    ]
