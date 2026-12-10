import asyncio
import json

import httpx
import pytest

from manoir_agents import llm, mesures, server
from manoir_agents.depot import Depot

CARTE = {"theme": "crypte", "salles": []}
TEXTE = {"nom": "Lame froide", "description": "Glacee."}


class LLMMesure:
    def __init__(self, reponses):
        self.reponses = list(reponses)

    async def completer(self, systeme, utilisateur, schema=None):
        reponse = self.reponses.pop(0)
        if isinstance(reponse, Exception):
            mesures.noter(modele="m", jetons_entree=0, jetons_sortie=0, cout=0, duree_ms=1, succes=False, erreur=reponse.categorie)
            raise reponse
        mesures.noter(modele="m", jetons_entree=100, jetons_sortie=20, cout=0.0002, duree_ms=5, succes=True, erreur="")
        return json.dumps(reponse) if isinstance(reponse, dict) else reponse


@pytest.fixture
def serveur(monkeypatch):
    depot = Depot("sqlite://")
    monkeypatch.setattr(server, "depot", depot)
    depot.sauver_partie("p1", "j1", {"carte": CARTE, "quete": {}, "classe": "mage", "fouillees": []})
    return depot


def butin_avec(monkeypatch, reponses):
    monkeypatch.setattr(server, "client", LLMMesure(reponses))
    monkeypatch.setattr(server.items, "tirer_butin", lambda niveau, source, graine: [{"type": "arme", "niveau": 1, "rarete": "commun"}])
    return asyncio.run(server.butin("p1", "monstre", 1))


def test_chaque_appel_est_mesure(serveur, monkeypatch):
    resultat = butin_avec(monkeypatch, [TEXTE])
    assert resultat["appels_ia"] == [
        {"usage": "donjon_item", "modele": "m", "jetons_entree": 100, "jetons_sortie": 20, "cout": 0.0002, "duree_ms": 5, "succes": True, "erreur": ""}
    ]


def test_panne_du_fournisseur_donne_sa_categorie(serveur, monkeypatch):
    resultat = butin_avec(monkeypatch, [mesures.ErreurFournisseur("credit")])
    assert resultat["categorie"] == "credit"
    assert "erreur" in resultat
    assert resultat["appels_ia"][0]["erreur"] == "credit"
    assert serveur.inventaire("j1")["objets"] == []


def test_reponse_inexploitable(serveur, monkeypatch):
    resultat = butin_avec(monkeypatch, ["pas du json", "toujours pas"])
    assert resultat["categorie"] == "inexploitable"
    assert [a["erreur"] for a in resultat["appels_ia"]] == ["rejet", "rejet"]


def test_sans_appel_ia_rien_n_est_ajoute(serveur):
    assert "appels_ia" not in asyncio.run(server.voir_inventaire("j1"))


def openrouter_avec(monkeypatch, gestion):
    vrai_client = httpx.AsyncClient

    def client_simule(**options):
        return vrai_client(transport=httpx.MockTransport(gestion), **options)

    monkeypatch.setattr(llm.httpx, "AsyncClient", client_simule)
    jeton = mesures.ouvrir()
    try:
        texte = asyncio.run(llm.OpenRouter().completer("s", "u"))
    except mesures.ErreurFournisseur as erreur:
        texte = erreur.categorie
    return texte, mesures.fermer(jeton)["appels"]


def test_openrouter_lit_jetons_et_cout(monkeypatch):
    corps = {"model": "deepseek/x", "choices": [{"message": {"content": "{}"}}], "usage": {"prompt_tokens": 812, "completion_tokens": 240, "cost": 0.00041}}
    texte, appels = openrouter_avec(monkeypatch, lambda requete: httpx.Response(200, json=corps))
    assert texte == "{}"
    assert appels[0]["jetons_entree"] == 812
    assert appels[0]["jetons_sortie"] == 240
    assert appels[0]["cout"] == 0.00041
    assert appels[0]["modele"] == "deepseek/x"


@pytest.mark.parametrize(
    ("gestion", "categorie"),
    [
        (lambda requete: httpx.Response(402, json={}), "credit"),
        (lambda requete: httpx.Response(503, json={}), "panne"),
        (lambda requete: (_ for _ in ()).throw(httpx.ReadTimeout("lent")), "delai"),
    ],
)
def test_openrouter_classe_les_pannes(monkeypatch, gestion, categorie):
    texte, appels = openrouter_avec(monkeypatch, gestion)
    assert texte == categorie
    assert appels[0]["succes"] is False
    assert appels[0]["erreur"] == categorie
