import os
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def variable_obligatoire(nom):
    valeur = os.environ.get(nom)
    if not valeur:
        raise ImproperlyConfigured(
            f"La variable d'environnement {nom} est obligatoire (voir .env.example)."
        )
    return valeur


def liste(nom, defaut=""):
    valeur = os.environ.get(nom, defaut)
    return [element.strip() for element in valeur.split(",") if element.strip()]


SECRET_KEY = variable_obligatoire("SECRET_KEY")

DEBUG = os.environ.get("DEBUG", "False").lower() == "true"

ALLOWED_HOSTS = liste("ALLOWED_HOSTS", "localhost,127.0.0.1")

CSRF_TRUSTED_ORIGINS = liste("CSRF_TRUSTED_ORIGINS")
if DEBUG:
    # En local, le navigateur est sur le site Vite (port 5173) et le proxy relaie les appels vers
    # Django (port 8000) : l'en-tête Origin ne correspond pas à l'hôte vu par Django, sans cette ligne.
    CSRF_TRUSTED_ORIGINS += ["http://localhost:5173", "http://127.0.0.1:5173"]

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG


INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "accounts",
    "game",
]

AUTH_USER_MODEL = "accounts.User"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


DATABASES = {
    "default": dj_database_url.parse(
        variable_obligatoire("DATABASE_URL"),
        conn_max_age=600,
    )
}

# Le cache sert à compter les tentatives de connexion (voir accounts/limites.py). Il est dans la
# base car gunicorn lance plusieurs processus : un cache en mémoire aurait un compteur par processus.
# La table se crée avec `python manage.py createcachetable` (à lancer aussi au déploiement).
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "cache_django",
    }
}

# --- E-mails (vérification du compte) ---
# Par défaut, les e-mails s'affichent dans la console de `runserver` : rien n'est envoyé en local.
# En production : EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend, et la clé API Resend
# dans EMAIL_HOST_PASSWORD (Resend s'utilise comme un serveur SMTP, l'identifiant est « resend »).
_backend_email = (
    os.environ.get("EMAIL_BACKEND") or "django.core.mail.backends.console.EmailBackend"
)
MAILERS = {"default": {"BACKEND": _backend_email}}
if _backend_email.endswith("smtp.EmailBackend"):
    MAILERS["default"]["OPTIONS"] = {
        "host": os.environ.get("EMAIL_HOST", "smtp.resend.com"),
        "port": int(os.environ.get("EMAIL_PORT", "587")),
        "username": os.environ.get("EMAIL_HOST_USER", "resend"),
        "password": variable_obligatoire("EMAIL_HOST_PASSWORD"),
        "use_tls": True,
    }
# Adresse d'expéditeur : son domaine doit être vérifié dans Resend.
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "noreply@localhost")
# Adresse du site, pour les liens placés dans les e-mails (sans « / » final).
URL_DU_SITE = os.environ.get("URL_DU_SITE", "http://localhost:5173")

# Nombre de proxys entre le joueur et Django (0 en local). Sert à retrouver l'adresse IP du joueur
# dans X-Forwarded-For. Trop bas : tous les joueurs semblent avoir l'IP du proxy et partagent la même
# limite. Trop haut : un visiteur peut falsifier son IP et contourner la limite.
NOMBRE_DE_PROXYS = int(os.environ.get("NOMBRE_DE_PROXYS", "0"))


# --- Mots de passe ---

# Durée de validité du lien « mot de passe oublié », en secondes (une heure).
PASSWORD_RESET_TIMEOUT = 60 * 60

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
        "OPTIONS": {"user_attributes": ("email", "pseudo")},
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]


LANGUAGE_CODE = "fr"

TIME_ZONE = "Europe/Brussels"

USE_I18N = True

USE_TZ = True


STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"


OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
IA_MODELE_THEME = os.environ.get("IA_MODELE_THEME", "deepseek/deepseek-v4.1-flash-1017")
IA_DELAI_SECONDES = float(os.environ.get("IA_DELAI_SECONDES", "60"))
IA_QUOTA_JOUR = int(os.environ.get("IA_QUOTA_JOUR", "30"))
IA_QUOTA_AVENTURIER = int(os.environ.get("IA_QUOTA_AVENTURIER", "150"))
IA_QUOTA_LEGENDE = int(os.environ.get("IA_QUOTA_LEGENDE", "500"))
PRIX_AVENTURIER = os.environ.get("PRIX_AVENTURIER", "4.99")
PRIX_LEGENDE = os.environ.get("PRIX_LEGENDE", "9.99")
TAUX_USD_EUR = os.environ.get("TAUX_USD_EUR", "0.92")
COUT_APPEL_PAR_DEFAUT = os.environ.get("COUT_APPEL_PAR_DEFAUT", "0.0005")


def separer_modele(valeur, fournisseur):
    prefixe, _, reste = valeur.partition(":")
    if prefixe.lower() in ("ollama", "openrouter") and reste:
        return prefixe.lower(), reste
    return fournisseur, valeur


IA_FOURNISSEUR_ENIGME, IA_MODELE_ENIGME = separer_modele(
    os.environ.get("IA_MODELE_ENIGME") or os.environ.get("IA_MODELE_RAPIDE") or "",
    os.environ.get("IA_FOURNISSEUR_ENIGME", "openrouter").lower(),
)
if not IA_MODELE_ENIGME:
    IA_MODELE_ENIGME = (
        "ministral-3:latest" if IA_FOURNISSEUR_ENIGME == "ollama" else IA_MODELE_THEME
    )
IA_FOURNISSEUR_SECOURS, IA_MODELE_SECOURS = separer_modele(
    os.environ.get("IA_MODELE_SECOURS", ""), "openrouter"
)
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434/v1")
OLLAMA_CLIENT_ID = os.environ.get("OLLAMA_CF_ID", "")
OLLAMA_CLIENT_SECRET = os.environ.get("OLLAMA_CF_SECRET", "")
OLLAMA_ENTETE_ID = os.environ.get("OLLAMA_ENTETE_ID", "CF-Access-Client-Id")
OLLAMA_ENTETE_SECRET = os.environ.get("OLLAMA_ENTETE_SECRET", "CF-Access-Client-Secret")
ENIGMES_GENERATION_FOND = os.environ.get("ENIGMES_GENERATION_FOND", "True").lower() in (
    "1",
    "true",
    "yes",
    "oui",
)
ENIGMES_PAR_NIVEAU = int(os.environ.get("ENIGMES_PAR_NIVEAU", "4"))
ENIGMES_AVANCE = int(os.environ.get("ENIGMES_AVANCE", "3"))
ENIGMES_AVANCE_SUIVANT = int(os.environ.get("ENIGMES_AVANCE_SUIVANT", "2"))

SECURITE_BLOCAGES_HEURE = int(os.environ.get("SECURITE_BLOCAGES_HEURE", "5"))
IA_FOURNISSEUR_GUIDE, IA_MODELE_GUIDE = separer_modele(
    os.environ.get("IA_MODELE_GUIDE") or "", IA_FOURNISSEUR_ENIGME
)
if not IA_MODELE_GUIDE:
    IA_FOURNISSEUR_GUIDE, IA_MODELE_GUIDE = IA_FOURNISSEUR_ENIGME, IA_MODELE_ENIGME
ADMIN_JETON_LECTURE = os.environ.get("ADMIN_JETON_LECTURE", "")
ADMIN_JETON_ECRITURE = os.environ.get("ADMIN_JETON_ECRITURE", "")
ADMIN_REQUETES_MINUTE = int(os.environ.get("ADMIN_REQUETES_MINUTE", "60"))
MANOIR_AGENTS_URL = os.environ.get("MANOIR_AGENTS_URL", "")
MANOIR_AGENTS_JETON = os.environ.get("MANOIR_AGENTS_JETON", "")
MANOIR_AGENTS_DELAI = float(os.environ.get("MANOIR_AGENTS_DELAI", "90"))
DONJON_PARTIES_JOUR = int(os.environ.get("DONJON_PARTIES_JOUR", "20"))
DONJON_PERSONNAGES_MAX = int(os.environ.get("DONJON_PERSONNAGES_MAX", "3"))
DONJON_PERSONNAGES_PLAFOND = int(os.environ.get("DONJON_PERSONNAGES_PLAFOND", "6"))
DONJON_ETAGES_PAR_PLACE = int(os.environ.get("DONJON_ETAGES_PAR_PLACE", "10"))
