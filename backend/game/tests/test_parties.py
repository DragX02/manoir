import pytest
from django.test import Client

from accounts.models import User
from game.enigmes import TYPES_CONNUS
from game.models import Partie, Theme
from game.palette import contraste, verifier_palette

pytestmark = pytest.mark.django_db


@pytest.fixture
def joueur():
    return User.objects.create_user(
        "joueur@example.com", "Joueur", "Un-mot-de-passe-solide-42"
    )


@pytest.fixture
def client(joueur):
    c = Client()
    c.force_login(joueur)
    return c


@pytest.fixture
def theme():
    return Theme.objects.create(
        nom="La Crypte",
        accroche="Une accroche assez longue.",
        description="x" * 40,
        ambiance="y" * 20,
        lieux=["Ossuaire", "Chapelle", "Caveau"],
        antagoniste="Comtesse Ysolde",
    )


def creer(client, corps):
    return client.post("/api/parties/", data=corps, content_type="application/json")


def test_types_d_enigmes_par_categorie():
    r = Client().get("/api/enigmes/types")
    assert r.status_code == 200
    categories = r.json()
    assert [c["nom"] for c in categories] == [
        "Visuelles et observation",
        "Mathématiques et logique",
        "Manipulation et mécanismes",
    ]
    ids = [t["id"] for c in categories for t in c["types"]]
    assert ids == TYPES_CONNUS and len(ids) == 11


def test_creer_une_partie(client, joueur, theme):
    r = creer(
        client, {"theme_id": theme.id, "types": ["balance", "objet_cache", "balance"]}
    )
    assert r.status_code == 201
    donnees = r.json()
    assert donnees["types"] == ["objet_cache", "balance"]
    assert donnees["niveau"] == 1 and donnees["reussites"] == 0
    assert donnees["theme"]["nom"] == "La Crypte"
    partie = Partie.objects.get()
    assert partie.joueur == joueur


def test_au_moins_un_type(client, theme):
    r = creer(client, {"theme_id": theme.id, "types": []})
    assert r.status_code == 422
    assert not Partie.objects.exists()


def test_type_inconnu_refuse(client, theme):
    r = creer(client, {"theme_id": theme.id, "types": ["balance", "pendu"]})
    assert r.status_code == 422
    assert r.json()["detail"] == "Un type d'énigme demandé n'existe pas."


def test_theme_inconnu(client):
    r = creer(client, {"theme_id": 999, "types": ["balance"]})
    assert r.status_code == 404


def test_voir_sa_partie_mais_pas_celle_des_autres(client, theme):
    partie_id = creer(client, {"theme_id": theme.id, "types": ["taquin"]}).json()["id"]
    assert client.get(f"/api/parties/{partie_id}").status_code == 200
    autre = User.objects.create_user(
        "autre@example.com", "Autre", "Un-mot-de-passe-solide-42"
    )
    intrus = Client()
    intrus.force_login(autre)
    assert intrus.get(f"/api/parties/{partie_id}").status_code == 404


def test_connexion_obligatoire(theme):
    r = Client().post(
        "/api/parties/",
        data={"theme_id": theme.id, "types": ["balance"]},
        content_type="application/json",
    )
    assert r.status_code == 401


def test_contraste():
    assert round(contraste("#000000", "#ffffff"), 1) == 21.0
    assert contraste("#777777", "#777777") == 1


def test_palette_trop_claire_refusee():
    palette = {
        "fond": "#f0f0f0",
        "panneau": "#000000",
        "sol": "#000000",
        "sol2": "#000000",
        "mur": "#000000",
        "accent": "#000000",
        "sur_accent": "#ffffff",
        "lueur": "#ffffff",
        "texte": "#ffffff",
    }
    problemes = verifier_palette(palette)
    assert any("fond doit rester très sombre" in p for p in problemes)
    assert any("texte sur fond" in p for p in problemes)
