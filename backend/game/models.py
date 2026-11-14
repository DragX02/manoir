from django.conf import settings
from django.db import models
from django.db.models.functions import Lower


class Theme(models.Model):
    nom = models.CharField(max_length=60)
    idee = models.CharField("idée du joueur", max_length=120, blank=True)
    accroche = models.CharField(max_length=160)
    description = models.TextField()
    ambiance = models.TextField()
    lieux = models.JSONField(default=list)
    antagoniste = models.CharField(max_length=80)
    palette = models.JSONField(default=dict, blank=True)
    effet = models.CharField(max_length=20, default="bougies")
    modele = models.CharField("modèle IA", max_length=80, blank=True)
    cree_par = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="themes",
    )
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "thème"
        ordering = ["-cree_le"]
        constraints = [
            models.UniqueConstraint(Lower("nom"), name="theme_nom_unique_sans_casse"),
        ]

    def __str__(self):
        return self.nom


class AppelIA(models.Model):
    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="appels_ia",
    )
    usage = models.CharField(max_length=30)
    modele = models.CharField("modèle", max_length=80)
    jetons_entree = models.PositiveIntegerField(default=0)
    jetons_sortie = models.PositiveIntegerField(default=0)
    cout = models.DecimalField("coût ($)", max_digits=10, decimal_places=6, default=0)
    duree_ms = models.PositiveIntegerField(default=0)
    succes = models.BooleanField(default=False)
    erreur = models.CharField(max_length=20, blank=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "appel IA"
        verbose_name_plural = "appels IA"
        ordering = ["-cree_le"]

    def __str__(self):
        return f"{self.usage} · {self.modele}"


class Partie(models.Model):
    joueur = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="parties"
    )
    theme = models.ForeignKey(Theme, on_delete=models.PROTECT, related_name="parties")
    types = models.JSONField("types d'énigmes", default=list)
    niveau = models.PositiveSmallIntegerField(default=1)
    reussites = models.PositiveSmallIntegerField(
        "énigmes réussies au niveau", default=0
    )
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-cree_le"]

    def __str__(self):
        return f"{self.joueur} · {self.theme} · niveau {self.niveau}"
