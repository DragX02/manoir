from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import UserCreationForm

from .models import User


class CreationUserForm(UserCreationForm):
    class Meta:
        model = User
        fields = ("email", "pseudo")


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    add_form = CreationUserForm
    ordering = ("email",)
    list_display = ("email", "pseudo", "palier", "is_active", "is_staff", "date_joined")
    list_filter = ("palier", "is_active", "is_staff", "groups")
    search_fields = ("email", "pseudo")
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Profil", {"fields": ("pseudo", "palier")}),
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
