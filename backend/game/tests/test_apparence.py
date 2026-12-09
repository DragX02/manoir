import json

import pytest
from django.test import Client

from accounts.models import User
from game import api_donjon
from game.apparence import (
    CURSEURS,
    PEAUX_DEMON,
    ApparenceInvalide,
    valider_apparence,
)
from game.models import ProfilDonjon

pytestmark = pytest.mark.django_db


class Agents:
    def __init__(self):
        self.appels = []
        self.inventaires = {}
        self.supplement = []

    def __call__(self, outil, **arguments):
        self.appels.append((outil, arguments))
        if outil == "donner_depart":
            cle = arguments["joueur_id"]
            if cle in self.inventaires:
                return {"objets": [], "inventaire": {}}
            objets = [
                {"id": f"{cle}-{e}", "type": "armure", "emplacement": e}
                for e in ("torse", "mains", "jambes", "pieds")
            ] + [{"id": f"{cle}-arme", "type": "arme"}]
            self.inventaires[cle] = objets
            return {"objets": objets, "inventaire": {"objets": objets}}
        if outil == "voir_inventaire":
            objets = self.inventaires.get(arguments["joueur_id"], [])
            return {"objets": objets + self.supplement, "matieres": {}}
        return {"ok": True}


@pytest.fixture
def agents(monkeypatch):
    faux = Agents()
    monkeypatch.setattr(api_donjon, "appeler_agent", faux)
    return faux


@pytest.fixture
def joueur():
    utilisateur = User.objects.create_user(
        "apparence@example.com", "apparence", "Un-mot-de-passe-solide-42"
    )
    client = Client()
    client.force_login(utilisateur)
    return client


def envoyer(client, chemin, donnees=None, methode="post"):
    return getattr(client, methode)(
        f"/api/donjon/{chemin}",
        data=json.dumps(donnees or {}),
        content_type="application/json",
    )


def apparence(**changements):
    base = {
        "morpho": 0.5,
        "carrure": 1.04,
        "corpulence": 0.2,
        "coiffure": "tresses",
        "barbe": "aucune",
        "marque": "peinture",
        "couleurs": {"peau": "#a8714b", "cheveux": "#d9b26a"},
    }
    return {**base, **changements}


def test_valeurs_par_defaut_completes():
    propre = valider_apparence("mage", {})
    assert set(CURSEURS) <= set(propre)
    assert propre["carrure"] == 1.0
    assert propre["coiffure"] == "aucune"
    assert set(propre["couleurs"]) == {"peau", "cheveux", "yeux", "peinture"}


@pytest.mark.parametrize(
    "mauvais",
    [
        {"morpho": 1.5},
        {"carrure": 0.5},
        {"taille": 2},
        {"oreilles": -0.1},
        {"morpho": "beaucoup"},
        {"morpho": True},
        {"coiffure": "iroquoise"},
        {"couleurs": {"peau": "#ff00ff"}},
        {"couleurs": {"peau": "rouge"}},
        {"couleurs": {"aura": "#ffffff"}},
        {"script": "<b>"},
    ],
)
def test_valeurs_hors_bornes_refusees(mauvais):
    with pytest.raises(ApparenceInvalide):
        valider_apparence("mage", mauvais)


def test_peau_demoniaque_reservee_au_demon():
    demon = {"couleurs": {"peau": PEAUX_DEMON[0]}}
    assert valider_apparence("demon", demon)["couleurs"]["peau"] == PEAUX_DEMON[0]
    with pytest.raises(ApparenceInvalide):
        valider_apparence("guerrier", demon)


def test_creation_avec_apparence_et_equipement_de_depart(joueur, agents):
    reponse = envoyer(
        joueur,
        "personnages",
        {"pseudo": "Lyra", "classe": "mage", "apparence": apparence()},
    )
    assert reponse.status_code == 200
    assert reponse.json()["apparence"]["coiffure"] == "tresses"
    profil = ProfilDonjon.objects.get(pseudo="Lyra")
    assert profil.apparence["couleurs"]["peau"] == "#a8714b"
    assert set(profil.equipement) == {"torse", "mains", "jambes", "pieds", "arme"}
    assert (
        "donner_depart",
        {"joueur_id": profil.cle_agents, "classe": "mage"},
    ) in agents.appels


def test_creation_refusee_si_apparence_invalide(joueur, agents):
    reponse = envoyer(
        joueur,
        "personnages",
        {"pseudo": "Lyra", "classe": "mage", "apparence": apparence(morpho=9)},
    )
    assert reponse.status_code == 400
    assert reponse.json()["categorie"] == "apparence"
    assert not ProfilDonjon.objects.exists()


def test_creation_sans_agents_garde_le_personnage(joueur, settings):
    settings.MANOIR_AGENTS_URL = ""
    reponse = envoyer(joueur, "personnages", {"pseudo": "Seul", "classe": "rodeur"})
    assert reponse.status_code == 200
    assert ProfilDonjon.objects.get(pseudo="Seul").equipement == {}


def test_retoucher_son_apparence(joueur, agents):
    perso = envoyer(joueur, "personnages", {"pseudo": "Kael", "classe": "demon"}).json()
    nouvelle = apparence(couleurs={"peau": PEAUX_DEMON[2]})
    reponse = envoyer(
        joueur, f"personnages/{perso['id']}/apparence", {"apparence": nouvelle}, "put"
    )
    assert reponse.status_code == 200
    assert (
        ProfilDonjon.objects.get(id=perso["id"]).apparence["couleurs"]["peau"]
        == PEAUX_DEMON[2]
    )
    refus = envoyer(
        joueur, f"personnages/{perso['id']}/apparence", {"apparence": {"nez": 3}}, "put"
    )
    assert refus.status_code == 400


def test_pas_d_apparence_sur_le_personnage_d_un_autre(joueur, agents):
    perso = envoyer(joueur, "personnages", {"pseudo": "Kael", "classe": "demon"}).json()
    intrus = Client()
    intrus.force_login(
        User.objects.create_user(
            "intrus@example.com", "intrus", "Un-mot-de-passe-solide-42"
        )
    )
    reponse = envoyer(
        intrus, f"personnages/{perso['id']}/apparence", {"apparence": {}}, "put"
    )
    assert reponse.status_code == 404


def test_choisir_donne_le_depart_une_seule_fois(joueur, agents):
    perso = envoyer(
        joueur, "personnages", {"pseudo": "Kael", "classe": "guerrier"}
    ).json()
    envoyer(joueur, f"personnages/{perso['id']}/choisir")
    profil = ProfilDonjon.objects.get(id=perso["id"])
    assert len(agents.inventaires) == 1
    assert profil.equipement["torse"].endswith("-torse")


def test_ancienne_armure_devient_torse(joueur, agents):
    agents.supplement = [
        {"id": "vieille", "type": "armure"},
        {"id": "a1", "type": "arme"},
    ]
    envoyer(joueur, "personnages", {"pseudo": "Kael", "classe": "guerrier"})
    reponse = envoyer(
        joueur,
        "profil",
        {
            "classe": "guerrier",
            "experience": 0,
            "equipement": {"armure": "vieille", "arme": "a1", "bague": "x"},
        },
        "put",
    )
    assert reponse.status_code == 200
    assert reponse.json()["equipement"] == {"torse": "vieille", "arme": "a1"}


def test_emplacements_acceptes(joueur, agents):
    envoyer(joueur, "personnages", {"pseudo": "Kael", "classe": "guerrier"})
    equipement = {
        e: f"o-{e}" for e in ("arme", "tete", "torse", "mains", "jambes", "pieds")
    }
    agents.supplement = [{"id": "o-arme", "type": "arme"}] + [
        {"id": f"o-{e}", "type": "armure", "emplacement": e}
        for e in ("tete", "torse", "mains", "jambes", "pieds")
    ]
    reponse = envoyer(
        joueur,
        "profil",
        {"classe": "guerrier", "experience": 0, "equipement": equipement},
        "put",
    )
    assert reponse.json()["equipement"] == equipement


def test_options_d_apparence(joueur):
    options = joueur.get("/api/donjon/apparence/options?classe=demon").json()
    assert PEAUX_DEMON[0] in options["couleurs"]["peau"]
    assert options["curseurs"]["carrure"] == [0.92, 1.08]
    humain = joueur.get("/api/donjon/apparence/options?classe=mage").json()
    assert PEAUX_DEMON[0] not in humain["couleurs"]["peau"]
