import json

import pytest
from django.test import Client

from accounts.models import User
from game import api_donjon
from game.models import PartieDonjon

pytestmark = pytest.mark.django_db


class Agents:
    def __init__(self):
        self.appels = []
        self.bonne_reponse = "lune de sang"
        self.numero = 0

    def __call__(self, outil, **arguments):
        self.appels.append((outil, arguments))
        if outil == "nouvelle_partie":
            self.numero += 1
            return {
                "partie_id": f"partie{self.numero}",
                "carte": {"largeur": 9, "hauteur": 9, "cellules": [], "salles": []},
                "quete": {
                    "titre": f"Étage {self.numero}",
                    "boss": "Le Comte",
                    "enigme": "Quelle lune ?",
                    "items_cles": ["Calice", "Miroir", "Clef"],
                },
                "inventaire": {"objets": [], "matieres": {}},
            }
        if outil == "repondre_enigme":
            return {"sortie": arguments["reponse"].lower() == self.bonne_reponse}
        if outil == "deposer_items":
            return {
                "sortie": sorted(arguments["items_cles"])
                == ["Calice", "Clef", "Miroir"]
            }
        return {"ok": True}


@pytest.fixture
def agents(monkeypatch):
    faux = Agents()
    monkeypatch.setattr(api_donjon, "appeler_agent", faux)
    return faux


def nouveau_client(email):
    utilisateur = User.objects.create_user(
        email, email.split("@")[0], "Un-mot-de-passe-solide-42"
    )
    client = Client()
    client.force_login(utilisateur)
    envoyer(client, "personnages", {"pseudo": email.split("@")[0], "classe": "mage"})
    return client


@pytest.fixture
def joueur(agents):
    return nouveau_client("etages@example.com")


def envoyer(client, chemin, donnees=None):
    return client.post(
        f"/api/donjon/{chemin}",
        data=json.dumps(donnees or {}),
        content_type="application/json",
    )


def premier_etage(client):
    reponse = envoyer(client, "parties", {"theme": "Crypte des cendres"})
    assert reponse.status_code == 200
    assert reponse.json()["etage"] == 1
    return reponse.json()["partie_id"]


def test_reussir_l_enigme_ouvre_l_etage_deux(joueur, agents):
    premiere = premier_etage(joueur)
    sortie = envoyer(joueur, f"parties/{premiere}/sortie", {"reponse": "Lune de Sang"})
    assert sortie.status_code == 200
    assert sortie.json() == {"sortie": True, "etage": 1, "etage_suivant": 2}
    suite = envoyer(joueur, "parties", {"theme": "ignoré", "suite_de": premiere})
    assert suite.status_code == 200
    assert suite.json()["etage"] == 2
    assert suite.json()["theme"] == "Crypte des cendres"
    deuxieme = PartieDonjon.objects.get(id=suite.json()["partie_id"])
    assert deuxieme.etage == 2
    assert deuxieme.precedente_id == premiere
    assert PartieDonjon.objects.get(id=premiere).statut == PartieDonjon.GAGNEE


def test_deposer_les_trois_items_des_sous_boss_ouvre_aussi_l_etage_deux(joueur):
    premiere = premier_etage(joueur)
    sortie = envoyer(
        joueur, f"parties/{premiere}/sortie", {"items": ["Miroir", "Clef", "Calice"]}
    )
    assert sortie.json()["etage_suivant"] == 2
    suite = envoyer(joueur, "parties", {"theme": "suite", "suite_de": premiere})
    assert suite.json()["etage"] == 2


def test_mauvaise_reponse_pas_d_etage_deux(joueur):
    premiere = premier_etage(joueur)
    sortie = envoyer(joueur, f"parties/{premiere}/sortie", {"reponse": "soleil"})
    assert sortie.json() == {"sortie": False}
    suite = envoyer(joueur, "parties", {"theme": "suite", "suite_de": premiere})
    assert suite.status_code == 409
    assert suite.json()["categorie"] == "etage"


def test_il_manque_un_item_pas_d_etage_deux(joueur):
    premiere = premier_etage(joueur)
    sortie = envoyer(
        joueur, f"parties/{premiere}/sortie", {"items": ["Calice", "Clef"]}
    )
    assert sortie.json() == {"sortie": False}
    assert PartieDonjon.objects.get(id=premiere).statut == PartieDonjon.EN_COURS


def test_un_etage_ne_se_franchit_qu_une_fois(joueur):
    premiere = premier_etage(joueur)
    envoyer(joueur, f"parties/{premiere}/sortie", {"reponse": "lune de sang"})
    assert (
        envoyer(joueur, "parties", {"theme": "suite", "suite_de": premiere}).status_code
        == 200
    )
    double = envoyer(joueur, "parties", {"theme": "suite", "suite_de": premiere})
    assert double.status_code == 409
    assert PartieDonjon.objects.filter(etage=2).count() == 1


def test_les_etages_s_enchainent(joueur):
    partie = premier_etage(joueur)
    for etage in (2, 3, 4):
        envoyer(joueur, f"parties/{partie}/sortie", {"reponse": "lune de sang"})
        suite = envoyer(joueur, "parties", {"theme": "suite", "suite_de": partie})
        assert suite.json()["etage"] == etage
        partie = suite.json()["partie_id"]


def test_on_ne_part_pas_de_l_etage_d_un_autre_joueur(joueur, agents):
    premiere = premier_etage(joueur)
    envoyer(joueur, f"parties/{premiere}/sortie", {"reponse": "lune de sang"})
    intrus = nouveau_client("intrus@example.com")
    refus = envoyer(intrus, "parties", {"theme": "suite", "suite_de": premiere})
    assert refus.status_code == 409


def test_une_partie_gagnee_ne_se_rejoue_pas(joueur):
    premiere = premier_etage(joueur)
    envoyer(joueur, f"parties/{premiere}/sortie", {"reponse": "lune de sang"})
    encore = envoyer(joueur, f"parties/{premiere}/sortie", {"reponse": "lune de sang"})
    assert encore.status_code == 409
