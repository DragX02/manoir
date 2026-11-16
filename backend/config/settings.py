"""
Réglages Django du projet.

Tout ce qui change d'un environnement à l'autre (poste local, CI, production) ou qui est
secret vient des variables d'environnement. Le modèle des variables est `.env.example`.
Aucun secret n'est écrit dans ce fichier.

Documentation : https://docs.djangoproject.com/en/6.1/ref/settings/
"""

import os
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


# --- Lecture de l'environnement ---


def variable_obligatoire(nom):
    """Renvoie la variable d'environnement, ou s'arrête avec un message clair si elle manque."""
    valeur = os.environ.get(nom)
    if not valeur:
        raise ImproperlyConfigured(
            f"La variable d'environnement {nom} est obligatoire (voir .env.example)."
        )
    return valeur


def liste(nom, defaut=""):
    """Lit une variable de type « a,b,c » et renvoie la liste ["a", "b", "c"]."""
    valeur = os.environ.get(nom, defaut)
    return [element.strip() for element in valeur.split(",") if element.strip()]


# --- Sécurité ---

SECRET_KEY = variable_obligatoire("SECRET_KEY")

# Faux par défaut : il faut demander explicitement le mode débogage (DEBUG=True en local).
DEBUG = os.environ.get("DEBUG", "False").lower() == "true"

ALLOWED_HOSTS = liste("ALLOWED_HOSTS", "localhost,127.0.0.1")

# Origines HTTPS autorisées pour les requêtes avec CSRF (ex. https://manoir.example.com).
CSRF_TRUSTED_ORIGINS = liste("CSRF_TRUSTED_ORIGINS")

# Derrière Cloudflare et le proxy de Coolify, la requête arrive en HTTP jusqu'à Django :
# le proxy indique le protocole d'origine dans cet en-tête, que Django doit croire.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Les cookies de session et de CSRF ne circulent qu'en HTTPS, sauf en développement local.
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG


# --- Applications ---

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

# Notre modèle d'utilisateur (connexion par e-mail). À définir AVANT la première migration :
# on ne peut plus changer de modèle d'utilisateur une fois les tables créées.
AUTH_USER_MODEL = "accounts.User"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # WhiteNoise sert les fichiers statiques (admin Django) sans serveur web à part.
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


# --- Base de données (PostgreSQL) ---

DATABASES = {
    "default": dj_database_url.parse(
        variable_obligatoire("DATABASE_URL"),
        # Réutilise les connexions pendant 10 minutes au lieu d'en ouvrir une par requête.
        conn_max_age=600,
    )
}


# --- Mots de passe ---

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
        # Refuse un mot de passe trop proche de l'e-mail ou du pseudo.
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


# --- Langue et heure ---

# Les messages de Django (dont ceux des validateurs de mot de passe) sont traduits en français.
LANGUAGE_CODE = "fr"

# Fuseau d'affichage (admin, formulaires). Avec USE_TZ, la base stocke toujours en UTC.
TIME_ZONE = "Europe/Brussels"

USE_I18N = True

USE_TZ = True


# --- Fichiers statiques ---

STATIC_URL = "static/"
# Dossier rempli par `manage.py collectstatic` et servi par WhiteNoise en production.
STATIC_ROOT = BASE_DIR / "staticfiles"


# --- E-mail ---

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
    """« ollama:ministral-3:3b » -> ("ollama", "ministral-3:3b") ; sans préfixe, garde le fournisseur."""
    prefixe, _, reste = valeur.partition(":")
    if prefixe.lower() in ("ollama", "openrouter") and reste:
        return prefixe.lower(), reste
    return fournisseur, valeur


# Fournisseur des énigmes : « ollama » (local, gratuit, sans quota) ou « openrouter ».
# Le modèle peut porter son fournisseur en préfixe : « ollama:ministral-3:3b ».
IA_FOURNISSEUR_ENIGME, IA_MODELE_ENIGME = separer_modele(
    os.environ.get("IA_MODELE_ENIGME") or os.environ.get("IA_MODELE_RAPIDE") or "",
    os.environ.get("IA_FOURNISSEUR_ENIGME", "ollama").lower(),
)
if not IA_MODELE_ENIGME:
    IA_MODELE_ENIGME = (
        "ministral-3:latest" if IA_FOURNISSEUR_ENIGME == "ollama" else IA_MODELE_THEME
    )
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434/v1")
# Identifiants du proxy devant Ollama (ex. Cloudflare Access). Vides = aucun en-tête envoyé.
OLLAMA_CLIENT_ID = os.environ.get("OLLAMA_CF_ID", "")
OLLAMA_CLIENT_SECRET = os.environ.get("OLLAMA_CF_SECRET", "")
OLLAMA_ENTETE_ID = os.environ.get("OLLAMA_ENTETE_ID", "CF-Access-Client-Id")
OLLAMA_ENTETE_SECRET = os.environ.get("OLLAMA_ENTETE_SECRET", "CF-Access-Client-Secret")
# Génère les énigmes suivantes dans un fil d'arrière-plan pendant que le joueur résout.
ENIGMES_GENERATION_FOND = os.environ.get("ENIGMES_GENERATION_FOND", "True").lower() in (
    "1",
    "true",
    "yes",
    "oui",
)
ENIGMES_PAR_NIVEAU = int(os.environ.get("ENIGMES_PAR_NIVEAU", "4"))
ENIGMES_AVANCE = int(os.environ.get("ENIGMES_AVANCE", "3"))
ENIGMES_AVANCE_SUIVANT = int(os.environ.get("ENIGMES_AVANCE_SUIVANT", "2"))
