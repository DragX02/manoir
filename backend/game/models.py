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
    masque = models.BooleanField("masqué par un admin", default=False)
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


class ReglageIA(models.Model):
    PANNES = [
        ("", "Aucune"),
        ("delai", "Délai dépassé"),
        ("panne", "Fournisseur en panne"),
        ("credit", "Crédit épuisé"),
        ("inexploitable", "Réponse inexploitable"),
    ]

    panne_simulee = models.CharField(
        "panne simulée", max_length=15, choices=PANNES, blank=True
    )
    maj_le = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "réglage IA"
        verbose_name_plural = "réglages IA"

    def __str__(self):
        return f"Panne simulée : {self.get_panne_simulee_display()}"

    @classmethod
    def courant(cls):
        return cls.objects.get_or_create(pk=1)[0]


class EnigmeStockee(models.Model):
    theme = models.ForeignKey(Theme, on_delete=models.CASCADE, related_name="enigmes")
    type = models.CharField(max_length=30)
    niveau = models.PositiveSmallIntegerField()
    donnees = models.JSONField()
    solution = models.JSONField()
    empreinte = models.CharField(max_length=64, blank=True, db_index=True)
    titre = models.CharField(max_length=60)
    mise_en_scene = models.TextField()
    noms = models.JSONField(default=list)
    indices = models.JSONField(default=list)
    texte_succes = models.CharField(max_length=240)
    retiree = models.BooleanField("retirée par un admin", default=False)
    modele = models.CharField(max_length=80, blank=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "énigme en stock"
        verbose_name_plural = "énigmes en stock"
        ordering = ["-cree_le"]
        indexes = [models.Index(fields=["theme", "niveau", "type"])]

    def __str__(self):
        return f"{self.theme} · niveau {self.niveau} · {self.type}"


class Partie(models.Model):
    EN_COURS = "en_cours"
    TERMINEE = "terminee"

    joueur = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="parties"
    )
    theme = models.ForeignKey(Theme, on_delete=models.PROTECT, related_name="parties")
    types = models.JSONField("types d'énigmes", default=list)
    niveau = models.PositiveSmallIntegerField(default=1)
    reussies_niveau = models.PositiveSmallIntegerField(
        "énigmes réussies au niveau", default=0
    )
    points = models.PositiveIntegerField(default=0)
    courante = models.ForeignKey(
        EnigmeStockee,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    indices_reveles = models.PositiveSmallIntegerField(default=0)
    erreurs = models.PositiveIntegerField(default=0)
    statut = models.CharField(max_length=10, default=EN_COURS)
    cree_le = models.DateTimeField(auto_now_add=True)
    maj_le = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-cree_le"]

    def __str__(self):
        return f"{self.joueur} · {self.theme} · niveau {self.niveau}"


class Resolution(models.Model):
    partie = models.ForeignKey(
        Partie, on_delete=models.CASCADE, related_name="resolutions"
    )
    enigme = models.ForeignKey(
        EnigmeStockee, on_delete=models.CASCADE, related_name="resolutions"
    )
    niveau = models.PositiveSmallIntegerField()
    points = models.PositiveIntegerField()
    indices = models.PositiveSmallIntegerField()
    resolue_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "résolution"
        constraints = [
            models.UniqueConstraint(
                fields=["partie", "enigme"], name="resolution_unique"
            )
        ]


class DemandeBloquee(models.Model):
    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="demandes_bloquees",
    )
    source = models.CharField(max_length=20)
    texte = models.CharField(max_length=500)
    raison = models.CharField(max_length=20)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "demande bloquée"
        verbose_name_plural = "demandes bloquées"
        ordering = ["-cree_le"]

    def __str__(self):
        return f"{self.source} · {self.raison}"


class JournalAdmin(models.Model):
    action = models.CharField(max_length=40)
    cible = models.CharField(max_length=120, blank=True)
    details = models.JSONField(default=dict, blank=True)
    cree_le = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "action admin"
        verbose_name_plural = "journal admin"
        ordering = ["-cree_le"]

    def __str__(self):
        return f"{self.action} · {self.cible}"


class PartieDonjon(models.Model):
    EN_COURS = "en_cours"
    GAGNEE = "gagnee"
    ABANDONNEE = "abandonnee"

    id = models.CharField(primary_key=True, max_length=32)
    joueur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="parties_donjon",
    )
    theme = models.CharField(max_length=80)
    personnage = models.ForeignKey(
        "ProfilDonjon",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="parties",
    )
    classe = models.CharField(max_length=20)
    statut = models.CharField(max_length=12, default=EN_COURS)
    etage = models.PositiveSmallIntegerField(default=1)
    precedente = models.OneToOneField(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="suivante",
    )
    butins = models.JSONField(default=dict, blank=True)
    indices = models.JSONField(default=list, blank=True)
    assets = models.PositiveSmallIntegerField(default=0)
    fouilles = models.PositiveSmallIntegerField(default=0)
    cree_le = models.DateTimeField(auto_now_add=True)
    maj_le = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "partie de donjon"
        verbose_name_plural = "parties de donjon"
        ordering = ["-cree_le"]

    def __str__(self):
        return f"{self.joueur} · {self.theme} · {self.classe}"


class ProfilDonjon(models.Model):
    joueur = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="personnages"
    )
    pseudo = models.CharField(max_length=20)
    cle_agents = models.CharField(max_length=40, unique=True)
    intro_vue = models.BooleanField("cinématique vue", default=False)
    classe = models.CharField(max_length=20, default="guerrier")
    experience = models.PositiveIntegerField(default=0)
    stats = models.JSONField(default=dict, blank=True)
    competences = models.JSONField(default=dict, blank=True)
    equipement = models.JSONField(default=dict, blank=True)
    potions_auto = models.JSONField(default=dict, blank=True)
    apparence = models.JSONField(default=dict, blank=True)
    origine = models.CharField(max_length=12, default="egare")
    cree_le = models.DateTimeField(auto_now_add=True)
    maj_le = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "personnage"
        verbose_name_plural = "personnages"
        ordering = ["cree_le"]
        constraints = [
            models.UniqueConstraint(
                Lower("pseudo"), name="personnage_pseudo_unique_sans_casse"
            ),
        ]

    def __str__(self):
        return f"{self.pseudo} · {self.classe} · {self.joueur}"
