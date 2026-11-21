import pytest


@pytest.fixture(autouse=True)
def sans_generation_de_fond(settings):
    settings.ENIGMES_GENERATION_FOND = False
