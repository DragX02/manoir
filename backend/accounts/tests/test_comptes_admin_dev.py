import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from accounts.models import User

pytestmark = pytest.mark.django_db


def test_cree_les_deux_comptes_admin(settings):
    settings.DEBUG = True
    call_command("comptes_admin_dev")

    for email in ("admin@manoir.com", "admin2@manoir.com"):
        user = User.objects.get(email=email)
        assert user.check_password("test1234")
        assert user.est_admin
        assert user.is_staff and user.is_superuser


def test_relancer_la_commande_ne_cree_pas_de_doublon(settings):
    settings.DEBUG = True
    call_command("comptes_admin_dev")
    call_command("comptes_admin_dev")
    assert User.objects.filter(email__endswith="@manoir.com").count() == 2


def test_refuse_sans_debug(settings):
    settings.DEBUG = False
    with pytest.raises(CommandError):
        call_command("comptes_admin_dev")
    assert not User.objects.exists()
