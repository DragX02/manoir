import pytest


@pytest.fixture(autouse=True)
def sans_generation_de_fond(settings):
    # Les tests restent synchrones : pas de fil qui écrirait dans la base en parallèle.
    settings.ENIGMES_GENERATION_FOND = False
