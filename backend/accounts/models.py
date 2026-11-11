from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.core.validators import MinLengthValidator, RegexValidator
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone

# Nom du groupe Django dont les membres sont les administrateurs du site.
NOM_GROUPE_ADMIN = "admin"


class UserManager(BaseUserManager):
    def create_user(self, email, pseudo, password=None, **champs):
        if not email:
            raise ValueError("L'adresse e-mail est obligatoire.")
        user = self.model(email=email, pseudo=pseudo, **champs)
        # Le mot de passe est haché ici : il n'est jamais stocké en clair.
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, pseudo, password=None, **champs):
        champs.setdefault("is_staff", True)
        champs.setdefault("is_superuser", True)
        # Un administrateur créé en ligne de commande n'a pas à confirmer son adresse par e-mail.
        champs.setdefault("email_verifie", True)
        return self.create_user(email, pseudo, password, **champs)

    def get_by_natural_key(self, email):
        # Django s'en sert pour la connexion : on cherche en minuscules, comme on enregistre.
        return self.get(email=email.strip().lower())


class User(AbstractBaseUser, PermissionsMixin):
    """Compte d'un joueur. Données minimales : e-mail, pseudo, mot de passe haché.

    Le rôle administrateur n'est pas un champ : c'est l'appartenance au groupe « admin ».
    """

    email = models.EmailField(
        "adresse e-mail",
        unique=True,
        error_messages={"unique": "Cette adresse e-mail est déjà utilisée."},
    )
    pseudo = models.CharField(
        max_length=30,
        validators=[
            MinLengthValidator(3, "Le pseudo doit faire au moins 3 caractères."),
            RegexValidator(
                r"^[\w-]+$",
                "Le pseudo ne peut contenir que des lettres, des chiffres, « _ » et « - ».",
            ),
        ],
    )
    # Faux : le compte est désactivé (il ne peut plus se connecter).
    is_active = models.BooleanField("actif", default=True)
    # Vrai : accès à l'admin Django. Réservé aux administrateurs.
    is_staff = models.BooleanField("accès à l'admin Django", default=False)
    date_joined = models.DateTimeField("date d'inscription", default=timezone.now)
    # Vrai une fois que le joueur a cliqué sur le lien reçu par e-mail (voir accounts/verification.py).
    email_verifie = models.BooleanField("e-mail vérifié", default=False)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["pseudo"]

    class Meta:
        verbose_name = "utilisateur"
        verbose_name_plural = "utilisateurs"
        constraints = [
            # Deux pseudos qui ne diffèrent que par la casse (Léa / léa) sont refusés.
            models.UniqueConstraint(
                Lower("pseudo"),
                name="pseudo_unique_sans_casse",
                violation_error_message="Ce pseudo est déjà utilisé.",
            ),
        ]

    def __str__(self):
        return self.pseudo

    def save(self, *args, **kwargs):
        # L'e-mail est toujours enregistré en minuscules : A@x.fr et a@x.fr sont le même compte.
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)

    @property
    def est_admin(self):
        return self.groups.filter(name=NOM_GROUPE_ADMIN).exists()
