from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("game", "0011_origine"),
    ]

    operations = [
        migrations.CreateModel(
            name="ReglageIA",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "panne_simulee",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("", "Aucune"),
                            ("delai", "Délai dépassé"),
                            ("panne", "Fournisseur en panne"),
                            ("credit", "Crédit épuisé"),
                            ("inexploitable", "Réponse inexploitable"),
                        ],
                        max_length=15,
                        verbose_name="panne simulée",
                    ),
                ),
                ("maj_le", models.DateTimeField(auto_now=True)),
            ],
            options={
                "verbose_name": "réglage IA",
                "verbose_name_plural": "réglages IA",
            },
        ),
    ]
