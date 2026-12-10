import json
from decimal import Decimal

import pytest
from django.contrib.auth.models import Group
from django.test import Client

from accounts.models import NOM_GROUPE_ADMIN, User
from game import api_donjon
from game.agents import AgentsIndisponibles, RefusAgents
from game.ia import ErreurIA, generer_json
from game.models import AppelIA, JournalAdmin, PartieDonjon, ReglageIA

pytestmark = pytest.mark.django_db

MOT_DE_PASSE = "Un-mot-de-passe-solide-42"


def mesure(usage="donjon_carte", cout="0.0004", succes=True, erreur=""):
    return {
        "usage": usage,
        "modele": "deepseek/x",
        "jetons_entree": 900,
        "jetons_sortie": 300,
        "cout": cout,
        "duree_ms": 1200,
        "succes": succes,
        "erreur": erreur,
    }


class Agents:
    def __init__(self):
        self.appels = []
        self.reponse = None

    def __call__(self, outil, **arguments):
        self.appels.append(outil)
        if isinstance(self.reponse, Exception):
            raise self.reponse
        if outil == "nouvelle_partie":
            return {
                "partie_id": f"p{len(self.appels)}",
                "carte": {"largeur": 9, "hauteur": 9, "cellules": [], "salles": []},
                "quete": {"titre": "T", "boss": "B", "enigme": "?", "items_cles": []},
                "inventaire": {"objets": [], "matieres": {}},
                "appels_ia": [mesure(), mesure("donjon_quete", "0.0006")],
            }
        return {"objets": [], "matieres": {}}


@pytest.fixture
def agents(monkeypatch):
    faux = Agents()
    monkeypatch.setattr(api_donjon, "appeler_agent", faux)
    return faux


def creer_joueur(pseudo="Joueur", **champs):
    return User.objects.create_user(
        f"{pseudo.lower()}@example.com", pseudo, MOT_DE_PASSE, **champs
    )


def client_de(utilisateur):
    client = Client()
    client.force_login(utilisateur)
    reponse = client.post(
        "/api/donjon/personnages",
        data=json.dumps({"pseudo": f"H{utilisateur.pseudo}", "classe": "guerrier"}),
        content_type="application/json",
    )
    assert reponse.status_code == 200
    return client


def entrer(client):
    return client.post(
        "/api/donjon/parties",
        data=json.dumps({"theme": "Crypte"}),
        content_type="application/json",
    )


def test_les_appels_des_agents_sont_journalises(agents):
    joueur = creer_joueur()
    reponse = entrer(client_de(joueur))
    assert reponse.status_code == 200
    assert "appels_ia" not in reponse.json()
    appels = AppelIA.objects.filter(utilisateur=joueur).order_by("usage")
    assert [a.usage for a in appels] == ["donjon_carte", "donjon_quete"]
    assert appels[0].jetons_entree == 900
    assert appels[0].cout == Decimal("0.0004")
    assert all(a.succes for a in appels)


@pytest.mark.parametrize(
    ("categorie", "statut"),
    [("delai", 504), ("panne", 503), ("credit", 402), ("inexploitable", 422)],
)
def test_panne_des_agents_garde_le_journal(agents, categorie, statut):
    joueur = creer_joueur()
    client = client_de(joueur)
    agents.reponse = AgentsIndisponibles(
        "x", categorie, [mesure(succes=False, erreur=categorie)]
    )
    reponse = entrer(client)
    assert reponse.status_code == statut
    assert reponse.json()["categorie"] == categorie
    assert AppelIA.objects.get(utilisateur=joueur).erreur == categorie
    assert not PartieDonjon.objects.exists()


def test_refus_garde_le_journal(agents):
    joueur = creer_joueur()
    client = client_de(joueur)
    agents.reponse = RefusAgents("theme refuse", [mesure()])
    assert entrer(client).status_code == 400
    assert AppelIA.objects.filter(utilisateur=joueur).count() == 1


@pytest.mark.parametrize(
    ("categorie", "statut"),
    [("delai", 504), ("panne", 503), ("credit", 402), ("inexploitable", 422)],
)
def test_panne_simulee_par_l_admin(agents, categorie, statut):
    ReglageIA.objects.create(pk=1, panne_simulee=categorie)
    joueur = creer_joueur()
    client = client_de(joueur)
    reponse = entrer(client)
    assert reponse.status_code == statut
    assert reponse.json()["categorie"] == categorie
    assert "nouvelle_partie" not in agents.appels
    assert AppelIA.objects.get(utilisateur=joueur).modele == "simulation"
    assert client.get("/api/donjon/inventaire").status_code == 200


def test_quota_selon_le_palier(agents, settings):
    settings.IA_QUOTA_JOUR = 2
    settings.IA_QUOTA_AVENTURIER = 10
    gratuit = creer_joueur("Gratuit")
    payant = creer_joueur("Payant", palier="aventurier")
    client_gratuit = client_de(gratuit)
    client_payant = client_de(payant)
    assert entrer(client_gratuit).status_code == 200
    reponse = entrer(client_gratuit)
    assert reponse.status_code == 429
    assert reponse.json()["categorie"] == "credit"
    assert entrer(client_payant).status_code == 200
    assert entrer(client_payant).status_code == 200


def test_generer_json_respecte_la_panne_simulee(monkeypatch):
    ReglageIA.objects.create(pk=1, panne_simulee="delai")

    def interdit(*args, **kwargs):
        raise AssertionError("le fournisseur ne doit pas etre appele")

    monkeypatch.setattr("game.ia.creer_client", interdit)
    with pytest.raises(ErreurIA) as erreur:
        generer_json(None, "s", "c", "theme", "m", 10)
    assert erreur.value.categorie == "delai"
    assert AppelIA.objects.get().erreur == "delai"


def test_tarifs_calcules_sur_les_couts_observes(settings):
    settings.IA_QUOTA_JOUR = 30
    settings.IA_QUOTA_AVENTURIER = 150
    settings.PRIX_AVENTURIER = "4.99"
    settings.TAUX_USD_EUR = "1"
    for _ in range(4):
        AppelIA.objects.create(usage="enigme", modele="m", cout=Decimal("0.0005"))
    AppelIA.objects.create(usage="enigme", modele="ollama", cout=0)
    tarifs = Client().get("/api/tarifs").json()
    assert tarifs["appels_mesures"] == 4
    assert tarifs["cout_appel"] == "0.000500"
    gratuit, aventurier, _ = tarifs["paliers"]
    assert gratuit == {
        "code": "gratuit",
        "nom": "Gratuit",
        "prix": "0.00",
        "quota_jour": 30,
        "cout_max_mois": "0.45",
        "marge": "-0.45",
    }
    assert aventurier["cout_max_mois"] == "2.25"
    assert aventurier["marge"] == "2.74"


def test_tarifs_sans_mesure_prennent_le_cout_par_defaut(settings):
    settings.COUT_APPEL_PAR_DEFAUT = "0.001"
    settings.TAUX_USD_EUR = "1"
    tarifs = Client().get("/api/tarifs").json()
    assert tarifs["appels_mesures"] == 0
    assert tarifs["cout_appel"] == "0.001000"
    assert tarifs["cout_etage"] is None


def admin():
    utilisateur = creer_joueur("Gardien")
    groupe, _ = Group.objects.get_or_create(name=NOM_GROUPE_ADMIN)
    utilisateur.groups.add(groupe)
    client = Client(enforce_csrf_checks=False)
    client.force_login(utilisateur)
    return client


def test_admin_regle_la_panne_simulee():
    client = admin()
    assert client.get("/api/tableau-admin/simulation").json()["panne_simulee"] == ""
    reponse = client.put(
        "/api/tableau-admin/simulation",
        data=json.dumps({"panne_simulee": "credit"}),
        content_type="application/json",
    )
    assert reponse.status_code == 200
    assert ReglageIA.courant().panne_simulee == "credit"
    assert JournalAdmin.objects.get().action == "simuler_panne_ia"
    reponse = client.put(
        "/api/tableau-admin/simulation",
        data=json.dumps({"panne_simulee": "autre"}),
        content_type="application/json",
    )
    assert reponse.status_code == 422


def test_joueur_ne_peut_pas_simuler():
    client = Client()
    client.force_login(creer_joueur())
    reponse = client.put(
        "/api/tableau-admin/simulation",
        data=json.dumps({"panne_simulee": "panne"}),
        content_type="application/json",
    )
    assert reponse.status_code == 403
    assert ReglageIA.objects.count() == 0


def gagner(partie_id):
    PartieDonjon.objects.filter(id=partie_id).update(statut=PartieDonjon.GAGNEE)


def descendre(client, partie_id):
    return client.post(
        "/api/donjon/parties",
        data=json.dumps({"theme": "Crypte", "suite_de": partie_id}),
        content_type="application/json",
    )


def test_quota_epuise_n_empeche_pas_de_finir_la_campagne(agents, settings):
    settings.IA_QUOTA_JOUR = 2
    joueur = creer_joueur()
    client = client_de(joueur)
    partie_id = entrer(client).json()["partie_id"]
    for etage in range(2, 11):
        gagner(partie_id)
        reponse = descendre(client, partie_id)
        assert reponse.status_code == 200, etage
        partie_id = reponse.json()["partie_id"]
    assert PartieDonjon.objects.get(id=partie_id).etage == 10
    gagner(partie_id)
    reponse = descendre(client, partie_id)
    assert reponse.status_code == 429
    assert reponse.json()["categorie"] == "credit"
    reponse = entrer(client)
    assert reponse.status_code == 429
