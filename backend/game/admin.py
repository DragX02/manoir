from django.contrib import admin

from .models import AppelIA, EnigmeStockee, Partie, Resolution, Theme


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
    list_display = (
        "cree_le",
        "joueur",
        "theme",
        "niveau",
        "reussies_niveau",
        "points",
        "erreurs",
        "statut",
    )
    list_filter = ("statut", "niveau")


@admin.register(EnigmeStockee)
class EnigmeStockeeAdmin(admin.ModelAdmin):
    list_display = ("cree_le", "theme", "niveau", "type", "titre", "modele")
    list_filter = ("type", "niveau", "theme")
    search_fields = ("titre", "mise_en_scene")


@admin.register(Resolution)
class ResolutionAdmin(admin.ModelAdmin):
    list_display = ("resolue_le", "partie", "enigme", "niveau", "points", "indices")
