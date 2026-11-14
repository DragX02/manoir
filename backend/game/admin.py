from django.contrib import admin

from .models import AppelIA, Partie, Theme


@admin.register(Theme)
class ThemeAdmin(admin.ModelAdmin):
    list_display = (
        "nom",
        "idee",
        "antagoniste",
        "effet",
        "modele",
        "cree_par",
        "cree_le",
    )
    search_fields = ("nom", "idee")


@admin.register(AppelIA)
class AppelIAAdmin(admin.ModelAdmin):
    list_display = (
        "cree_le",
        "usage",
        "modele",
        "utilisateur",
        "jetons_entree",
        "jetons_sortie",
        "cout",
        "duree_ms",
        "succes",
        "erreur",
    )
    list_filter = ("usage", "succes", "erreur", "modele")


@admin.register(Partie)
class PartieAdmin(admin.ModelAdmin):
    list_display = ("cree_le", "joueur", "theme", "niveau", "reussites")
    list_filter = ("niveau",)
