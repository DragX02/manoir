import uuid

import pytest


@pytest.fixture(autouse=True)
def cache_vide(settings):
    # Un cache en mémoire neuf par test : les compteurs de tentatives (accounts/limites.py) ne
    # passent pas d'un test à l'autre, et les tests n'ont pas besoin de la table du cache en base.
    settings.CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": f"tests-{uuid.uuid4()}",
        }
    }


@pytest.fixture(autouse=True)
def sans_generation_de_fond(settings):
    settings.ENIGMES_GENERATION_FOND = False
