import json
import uuid

import pytest
from django.test import Client

from accounts.models import User
from game.models import PartieDonjon, ProfilDonjon

pytestmark = pytest.mark.django_db


def creer_utilisateur(email="places@example.com"):
    return User.objects.create_user(
        email, email.split("@")[0], "Un-mot-de-passe-solide-42"
    )


@pytest.fixture
def utilisateur(settings):
    settings.DONJON_PERSONNAGES_MAX = 3
    settings.DONJON_PERSONNAGES_PLAFOND = 6
    settings.DONJON_ETAGES_PAR_PLACE = 10
    settings.MANOIR_AGENTS_URL = ""
    return creer_utilisateur()


@pytest.fixture
def client(utilisateur):
    c = Client()
    c.force_login(utilisateur)
    return c


def parties(utilisateur, nombre, statut=PartieDonjon.GAGNEE):
    for _ in range(nombre):
        PartieDonjon.objects.create(
            id=uuid.uuid4().hex,
            joueur=utilisateur,
            theme="Crypte",
            classe="mage",
            statut=statut,
        )


def creer(client, pseudo):
    return client.post(
        "/api/donjon/personnages",
        data=json.dumps({"pseudo": pseudo, "classe": "mage"}),
        content_type="application/json",
    )


def liste(client):
    return client.get("/api/donjon/personnages").json()


def test_trois_places_au_depart(client):
    donnees = liste(client)
    assert donnees["max"] == 3
    assert donnees["plafond"] == 6
    assert donnees["etages_reussis"] == 0
    assert donnees["etages_par_place"] == 10


def test_dix_etages_reussis_debloquent_une_place(client, utilisateur):
    parties(utilisateur, 9)
    assert liste(client)["max"] == 3
    parties(utilisateur, 1)
    assert liste(client)["max"] == 4
    parties(utilisateur, 10)
    assert liste(client)["max"] == 5


def test_les_parties_perdues_ou_en_cours_ne_comptent_pas(client, utilisateur):
    parties(utilisateur, 10, PartieDonjon.ABANDONNEE)
    parties(utilisateur, 10, PartieDonjon.EN_COURS)
    assert liste(client)["max"] == 3


def test_plafond_de_six_places(client, utilisateur):
    parties(utilisateur, 200)
    assert liste(client)["max"] == 6


def test_les_etages_d_un_autre_joueur_ne_comptent_pas(client):
    parties(creer_utilisateur("autre@example.com"), 30)
    assert liste(client)["max"] == 3


def test_la_place_debloquee_permet_de_creer(client, utilisateur):
    for pseudo in ("Alpha", "Bravo", "Charlie"):
        assert creer(client, pseudo).status_code == 200
    refus = creer(client, "Delta")
    assert refus.status_code == 409
    assert refus.json()["categorie"] == "limite"
    parties(utilisateur, 10)
    assert creer(client, "Delta").status_code == 200
    assert ProfilDonjon.objects.filter(joueur=utilisateur).count() == 4


def test_supprimer_un_personnage_garde_ses_etages(client, utilisateur):
    perso = creer(client, "Alpha").json()
    profil = ProfilDonjon.objects.get(id=perso["id"])
    for _ in range(10):
        PartieDonjon.objects.create(
            id=uuid.uuid4().hex,
            joueur=utilisateur,
            personnage=profil,
            theme="Crypte",
            classe="mage",
            statut=PartieDonjon.GAGNEE,
        )
    client.delete(f"/api/donjon/personnages/{perso['id']}")
    assert liste(client)["max"] == 4


def test_seul_le_serveur_compte_les_etages(client, utilisateur):
    for pseudo in ("Alpha", "Bravo", "Charlie"):
        creer(client, pseudo)
    triche = client.post(
        "/api/donjon/personnages",
        data=json.dumps({"pseudo": "Delta", "classe": "mage", "max": 6}),
        content_type="application/json",
    )
    assert triche.status_code in (409, 422)
    assert ProfilDonjon.objects.filter(joueur=utilisateur).count() == 3
