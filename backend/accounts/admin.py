from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import UserCreationForm

from .models import User


class CreationUserForm(UserCreationForm):
    # Le formulaire de Django attend un champ « username » : on lui donne nos champs.
    class Meta:
        model = User
        fields = ("email", "pseudo")


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    add_form = CreationUserForm
    ordering = ("email",)
    list_display = ("email", "pseudo", "is_active", "is_staff", "date_joined")
    list_filter = ("is_active", "is_staff", "groups")
    search_fields = ("email", "pseudo")
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Profil", {"fields": ("pseudo",)}),
        (
            "Droits",
            {"fields": ("is_active", "is_staff", "is_superuser", "groups")},
        ),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "pseudo", "password1", "password2"),
            },
        ),
    )
