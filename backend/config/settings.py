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
if DEBUG:
    # En local, le navigateur est sur le site Vite (port 5173) et le proxy relaie les appels vers
    # Django (port 8000) : l'en-tête Origin ne correspond pas à l'hôte vu par Django, sans cette ligne.
    CSRF_TRUSTED_ORIGINS += ["http://localhost:5173", "http://127.0.0.1:5173"]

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


OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
IA_MODELE_THEME = os.environ.get("IA_MODELE_THEME", "deepseek/deepseek-v4.1-flash-1017")
IA_DELAI_SECONDES = float(os.environ.get("IA_DELAI_SECONDES", "60"))
IA_QUOTA_JOUR = int(os.environ.get("IA_QUOTA_JOUR", "30"))
