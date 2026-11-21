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


MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.console.EmailBackend",
    },
}


OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
IA_MODELE_THEME = os.environ.get("IA_MODELE_THEME", "deepseek/deepseek-v4.1-flash-1017")
IA_DELAI_SECONDES = float(os.environ.get("IA_DELAI_SECONDES", "60"))
IA_QUOTA_JOUR = int(os.environ.get("IA_QUOTA_JOUR", "30"))


def separer_modele(valeur, fournisseur):
    prefixe, _, reste = valeur.partition(":")
    if prefixe.lower() in ("ollama", "openrouter") and reste:
        return prefixe.lower(), reste
    return fournisseur, valeur


IA_FOURNISSEUR_ENIGME, IA_MODELE_ENIGME = separer_modele(
    os.environ.get("IA_MODELE_ENIGME") or os.environ.get("IA_MODELE_RAPIDE") or "",
    os.environ.get("IA_FOURNISSEUR_ENIGME", "ollama").lower(),
)
if not IA_MODELE_ENIGME:
    IA_MODELE_ENIGME = (
        "ministral-3:latest" if IA_FOURNISSEUR_ENIGME == "ollama" else IA_MODELE_THEME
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
