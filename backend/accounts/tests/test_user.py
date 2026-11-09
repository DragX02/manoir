import pytest
from django.contrib.auth.models import Group
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import IntegrityError, transaction

from accounts.models import NOM_GROUPE_ADMIN, User

pytestmark = pytest.mark.django_db


def creer(
    email="joueur@example.com",
    pseudo="Joueur",
    mot_de_passe="Un-mot-de-passe-solide-42",
):
    return User.objects.create_user(email=email, pseudo=pseudo, password=mot_de_passe)


def test_creer_un_utilisateur_hache_le_mot_de_passe():
    user = creer()
    assert user.password != "Un-mot-de-passe-solide-42"
    assert user.check_password("Un-mot-de-passe-solide-42")


def test_l_email_est_enregistre_en_minuscules():
    user = creer(email="  Joueur@Example.COM ")
    assert user.email == "joueur@example.com"


def test_la_recherche_par_email_ignore_la_casse():
    user = creer()
    assert User.objects.get_by_natural_key("JOUEUR@example.com") == user


def test_deux_emails_qui_ne_different_que_par_la_casse_sont_refuses():
    creer(email="joueur@example.com", pseudo="Un")
    with pytest.raises(IntegrityError), transaction.atomic():
        creer(email="JOUEUR@example.com", pseudo="Deux")


def test_deux_pseudos_qui_ne_different_que_par_la_casse_sont_refuses():
    creer(email="a@example.com", pseudo="Lea")
    with pytest.raises(IntegrityError), transaction.atomic():
        creer(email="b@example.com", pseudo="lea")


@pytest.mark.parametrize("pseudo", ["ab", "avec espace", "a" * 31, "bad!"])
def test_pseudo_invalide(pseudo):
    user = User(email="x@example.com", pseudo=pseudo)
    with pytest.raises(ValidationError) as erreur:
        user.full_clean(exclude=["password"])
    assert "pseudo" in erreur.value.message_dict


def test_un_nouvel_utilisateur_n_est_ni_admin_ni_staff():
    user = creer()
    assert not user.est_admin
    assert not user.is_staff
    assert not user.is_superuser


def test_le_groupe_admin_existe_apres_les_migrations():
    assert Group.objects.filter(name=NOM_GROUPE_ADMIN).exists()


def test_promouvoir_donne_le_role_admin():
    user = creer()
    call_command("promouvoir", "JOUEUR@example.com")
    user.refresh_from_db()
    assert user.est_admin
    assert user.is_staff
    assert user.is_superuser


def test_promouvoir_un_compte_inconnu_echoue():
    with pytest.raises(CommandError):
        call_command("promouvoir", "inconnu@example.com")


def test_create_superuser_a_les_droits_d_admin_django():
    user = User.objects.create_superuser(
        email="root@example.com", pseudo="Root", password="Un-mot-de-passe-solide-42"
    )
    assert user.is_staff
    assert user.is_superuser
