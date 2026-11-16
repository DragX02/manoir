import json
from types import SimpleNamespace

import httpx2 as httpx
import pytest
from django.test import Client
from openai import APIStatusError, APITimeoutError

from accounts.models import User
from game import ia
from game.models import AppelIA, Theme

pytestmark = pytest.mark.django_db

PALETTE = {
    "fond": "#120809",
    "panneau": "#1C0F10",
    "sol": "#2b1517",
    "sol2": "#331a1c",
    "mur": "#5a2328",
    "accent": "#b3122a",
    "sur_accent": "#fbefe6",
    "lueur": "#f0a64a",
    "texte": "#ecdfcc",
}

REQUETE = httpx.Request("POST", "https://openrouter.ai/api/v1/chat/completions")


def theme_json(**changements):
    donnees = {
        "nom": "La Crypte de la Comtesse Écarlate",
        "accroche": "Sous la chapelle, la comtesse attend que le sang coule encore.",
        "description": "Une crypte creusée sous une chapelle en ruine. La comtesse y saignait ses servantes. Tu t'es réveillé enchaîné au bord de sa baignoire.",
        "ambiance": "Des gouttes tombent dans le noir. L'air sent le fer et la cire froide.",
        "lieux": [
            "Ossuaire",
            "Salle des bains de sang",
            "Chapelle effondrée",
            "Caveau de la comtesse",
        ],
        "antagoniste": "Comtesse Ysolde, la Saigneuse",
        "palette": PALETTE,
        "effet": "bougies",
    }
    return json.dumps({**donnees, **changements})


def reponse(texte, fin="stop", cout=0.0004):
    return SimpleNamespace(
        choices=[
            SimpleNamespace(finish_reason=fin, message=SimpleNamespace(content=texte))
        ],
        usage=SimpleNamespace(
            prompt_tokens=420, completion_tokens=230, model_extra={"cost": cout}
        ),
    )


def erreur_http(statut):
    return APIStatusError(
        "erreur", response=httpx.Response(statut, request=REQUETE), body=None
    )


class FauxClient:
    def __init__(self, sorties):
        self.sorties = list(sorties)
        self.appels = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self.create))

    def create(self, **parametres):
        self.appels.append(parametres)
        sortie = self.sorties.pop(0)
        if isinstance(sortie, Exception):
            raise sortie
        return sortie


@pytest.fixture
def ia_factice(monkeypatch, settings):
    settings.OPENROUTER_API_KEY = "cle-de-test"
    settings.IA_QUOTA_JOUR = 30

    def installer(*sorties):
        client = FauxClient(sorties)
        monkeypatch.setattr(ia, "creer_client", lambda *_: client)
        return client

    return installer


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


def demander(client, idee=""):
    return client.post(
        "/api/themes/", data={"idee": idee}, content_type="application/json"
    )


def test_nouveau_theme_genere_et_sauvegarde(client, joueur, ia_factice):
    faux = ia_factice(reponse(theme_json()))
    r = demander(client, "une crypte de comtesse")
    assert r.status_code == 201
    assert r.json()["nouveau"] is True
    theme = Theme.objects.get()
    assert theme.idee == "une crypte de comtesse"
    assert theme.cree_par == joueur
    assert len(theme.lieux) == 4
    appel = AppelIA.objects.get()
    assert appel.succes and appel.usage == "theme" and appel.jetons_sortie == 230
    assert str(appel.cout) == "0.000400"
    assert faux.appels[0]["model"] == "deepseek/deepseek-v4.1-flash-1017"
    assert faux.appels[0]["response_format"]["type"] == "json_schema"
    assert faux.appels[0]["extra_body"]["provider"]["data_collection"] == "deny"


def test_meme_idee_reutilise_le_theme_sans_appel(client, ia_factice):
    ia_factice(reponse(theme_json()))
    premier = demander(client, "Une crypte de comtesse").json()
    faux = ia_factice()
    r = demander(client, "  une   CRYPTE de comtesse ")
    assert r.status_code == 200
    assert r.json() == {**premier, "nouveau": False}
    assert faux.appels == []
    assert Theme.objects.count() == 1 and AppelIA.objects.count() == 1


def test_nom_du_theme_existant_reutilise_sans_appel(client, ia_factice):
    ia_factice(reponse(theme_json()))
    demander(client, "crypte")
    faux = ia_factice()
    r = demander(client, "la crypte de la comtesse Écarlate")
    assert r.status_code == 200 and faux.appels == []


def test_nom_genere_deja_pris_pas_de_doublon(client, ia_factice):
    ia_factice(
        reponse(theme_json()),
        reponse(theme_json(nom="LA CRYPTE DE LA COMTESSE ÉCARLATE")),
    )
    demander(client, "crypte")
    r = demander(client, "autre idée")
    assert r.status_code == 200 and r.json()["nouveau"] is False
    assert Theme.objects.count() == 1


def test_sans_idee_genere_un_theme_surprise(client, ia_factice):
    faux = ia_factice(reponse(theme_json()))
    r = demander(client)
    assert r.status_code == 201
    assert "surprends-moi" in faux.appels[0]["messages"][1]["content"]


def test_reponse_invalide_puis_correction(client, ia_factice):
    faux = ia_factice(
        reponse("pas du json"),
        reponse(theme_json(lieux=["Ossuaire", "Ossuaire", "Crypte", "Chapelle"])),
        reponse(theme_json()),
    )
    r = demander(client, "crypte")
    assert r.status_code == 201
    assert AppelIA.objects.count() == 3
    assert "ne respecte pas" in faux.appels[1]["messages"][-1]["content"]
    assert "différents" in faux.appels[2]["messages"][-1]["content"]


def test_trois_reponses_invalides_inexploitable(client, ia_factice):
    ia_factice(reponse("{}"), reponse("{}"), reponse("{}"))
    r = demander(client, "crypte")
    assert r.status_code == 422
    assert r.json()["categorie"] == "inexploitable"
    assert not Theme.objects.exists()


def test_reponse_coupee_inexploitable(client, ia_factice):
    ia_factice(reponse(theme_json(), fin="length"))
    r = demander(client, "crypte")
    assert r.status_code == 422 and r.json()["categorie"] == "inexploitable"


@pytest.mark.parametrize(
    ("erreur", "statut", "categorie"),
    [
        (APITimeoutError(request=REQUETE), 504, "delai"),
        (erreur_http(402), 402, "credit"),
        (erreur_http(500), 503, "panne"),
    ],
)
def test_erreurs_ia(client, ia_factice, erreur, statut, categorie):
    ia_factice(erreur)
    r = demander(client, "crypte")
    assert r.status_code == statut
    assert r.json()["categorie"] == categorie
    assert AppelIA.objects.get().erreur == categorie
    assert not Theme.objects.exists()


def test_format_strict_refuse_bascule_en_json_simple(client, ia_factice):
    faux = ia_factice(erreur_http(404), reponse(theme_json()))
    r = demander(client, "crypte")
    assert r.status_code == 201
    assert faux.appels[1]["response_format"] == {"type": "json_object"}


def test_quota_atteint_sans_appel(client, ia_factice, settings):
    settings.IA_QUOTA_JOUR = 0
    faux = ia_factice()
    r = demander(client, "crypte")
    assert r.status_code == 402 and faux.appels == []


def test_sans_cle_api_panne(client, settings):
    settings.OPENROUTER_API_KEY = ""
    r = demander(client, "crypte")
    assert r.status_code == 503


def test_idee_trop_longue_refusee(client, ia_factice):
    faux = ia_factice()
    r = demander(client, "x" * 121)
    assert r.status_code == 422 and faux.appels == []


def test_liste_et_detail(client, ia_factice):
    ia_factice(reponse(theme_json()))
    cree = demander(client, "crypte").json()["theme"]
    assert [t["nom"] for t in client.get("/api/themes/").json()] == [cree["nom"]]
    assert client.get(f"/api/themes/{cree['id']}").json() == cree
    assert client.get("/api/themes/999").status_code == 404


def test_connexion_obligatoire():
    anonyme = Client()
    assert anonyme.get("/api/themes/").status_code == 401
    assert (
        anonyme.post(
            "/api/themes/", data={}, content_type="application/json"
        ).status_code
        == 401
    )


def test_json_entoure_de_texte_accepte(client, ia_factice):
    ia_factice(reponse("Voici le thème :\n```json\n" + theme_json() + "\n```"))
    r = demander(client, "crypte")
    assert r.status_code == 201


def test_reponse_rejetee_notee_dans_le_journal(client, ia_factice):
    ia_factice(reponse("{}"), reponse(theme_json()))
    r = demander(client, "crypte")
    assert r.status_code == 201
    premier, second = AppelIA.objects.order_by("id")
    assert not premier.succes and premier.erreur == "rejet"
    assert second.succes and second.erreur == ""


def test_reponse_coupee_notee_dans_le_journal(client, ia_factice):
    ia_factice(reponse(theme_json(), fin="length"))
    demander(client, "crypte")
    assert AppelIA.objects.get().erreur == "coupee"


def test_lieux_en_trop_limites_a_six(client, ia_factice):
    lieux = [f"Salle numéro {i}" for i in range(8)]
    ia_factice(reponse(theme_json(lieux=lieux)))
    demander(client, "crypte")
    assert len(Theme.objects.get().lieux) == 6


def test_le_schema_envoye_a_l_ia_garde_tous_les_champs():
    from game.ia import format_reponse
    from game.themes import ThemeIA

    schema = format_reponse(ThemeIA, strict=True)["json_schema"]["schema"]
    assert set(schema["properties"]) == set(schema["required"])
    assert "description" in schema["properties"]
    assert "maxLength" not in schema["properties"]["nom"]


def test_palette_et_effet_sauvegardes(client, ia_factice):
    ia_factice(reponse(theme_json()))
    r = demander(client, "crypte")
    theme = Theme.objects.get()
    assert theme.palette["panneau"] == "#1c0f10"
    assert theme.effet == "bougies"
    assert r.json()["theme"]["palette"]["accent"] == "#b3122a"


def test_palette_illisible_redemandee(client, ia_factice):
    illisible = {**PALETTE, "texte": "#2a1515"}
    faux = ia_factice(
        reponse(theme_json(palette=illisible)),
        reponse(theme_json()),
    )
    r = demander(client, "crypte")
    assert r.status_code == 201
    assert "texte sur fond" in faux.appels[1]["messages"][-1]["content"]


def test_couleur_mal_ecrite_redemandee(client, ia_factice):
    faux = ia_factice(
        reponse(theme_json(palette={**PALETTE, "accent": "rouge"})),
        reponse(theme_json(effet="neige")),
        reponse(theme_json()),
    )
    assert demander(client, "crypte").status_code == 201
    assert len(faux.appels) == 3


def test_ancien_theme_sans_palette_recoit_la_palette_par_defaut(client):
    from game.palette import PALETTE_DEFAUT

    ancien = Theme.objects.create(
        nom="Vieux thème",
        accroche="Une accroche assez longue.",
        description="x" * 40,
        ambiance="y" * 20,
        lieux=["A", "B", "C"],
        antagoniste="Comte",
    )
    donnees = client.get(f"/api/themes/{ancien.id}").json()
    assert donnees["palette"] == PALETTE_DEFAUT
    assert donnees["effet"] == "bougies"
