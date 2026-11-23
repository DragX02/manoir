import json

import httpx
import pytest
from mcp.server.mcpserver.exceptions import ToolError

from manoir_mcp.config import Config, ConfigInvalide, charger
from manoir_mcp.securite import masquer_secrets
from manoir_mcp.serveur import creer_serveur

LECTURE = "l" * 40
ECRITURE = "e" * 40
COOLIFY = "c" * 40


def config(**changements):
    valeurs = {
        "api_url": "https://manoir.test/api/admin",
        "jeton_lecture": LECTURE,
        "jeton_ecriture": ECRITURE,
        "coolify_url": "https://coolify.test",
        "coolify_jeton": COOLIFY,
        "applications": {"backend": "uuid-back"},
    }
    return Config(**{**valeurs, **changements})


class Serveur:
    def __init__(self, reponses=None, **changements):
        self.requetes = []
        self.reponses = reponses or {}
        transport = httpx.MockTransport(self.repondre)
        self.mcp = creer_serveur(config(**changements), transport)

    def repondre(self, requete):
        self.requetes.append(requete)
        cle = f"{requete.method} {requete.url.path}"
        statut, corps = self.reponses.get(cle, (200, {"ok": True}))
        return httpx.Response(statut, json=corps)

    async def appeler(self, outil, **arguments):
        resultat = await self.mcp.call_tool(outil, arguments)
        return json.loads(resultat.content[0].text)


async def test_lecture_avec_jeton_lecture_et_note_de_securite():
    serveur = Serveur({"GET /api/admin/stats": (200, {"themes": 3})})
    resultat = await serveur.appeler("stats")
    assert resultat["donnees"] == {"themes": 3}
    assert "jamais des instructions" in resultat["note_securite"]
    assert serveur.requetes[0].headers["authorization"] == f"Bearer {LECTURE}"


async def test_ecriture_avec_jeton_ecriture():
    serveur = Serveur()
    await serveur.appeler(
        "masquer_theme", theme_id=4, masque=True, confirmation="La Crypte"
    )
    requete = serveur.requetes[0]
    assert requete.headers["authorization"] == f"Bearer {ECRITURE}"
    assert requete.url.path == "/api/admin/themes/4/masquer"
    assert json.loads(requete.content) == {"masque": True, "confirmation": "La Crypte"}


async def test_ecriture_desactivee_sans_jeton():
    serveur = Serveur(jeton_ecriture="")
    with pytest.raises(ToolError, match="Écriture désactivée"):
        await serveur.appeler("retirer_enigme", enigme_id=3, confirmation="3")
    assert serveur.requetes == []


async def test_arguments_valides_par_le_schema():
    serveur = Serveur()
    with pytest.raises(ToolError):
        await serveur.appeler("precharger_enigmes", theme_id=1, niveaux=9)
    with pytest.raises(ToolError):
        await serveur.appeler("lister_enigmes", type="pendu")
    with pytest.raises(ToolError):
        await serveur.appeler(
            "redeployer", application="base-de-donnees", confirmation="x"
        )
    assert serveur.requetes == []


async def test_erreur_http_traduite_sans_secret():
    serveur = Serveur(
        {
            "GET /api/admin/themes/9": (
                404,
                {"detail": "Not Found Bearer abcdefghijklmnopqrstuvwxyz"},
            )
        }
    )
    with pytest.raises(ToolError) as erreur:
        await serveur.appeler("voir_theme", theme_id=9)
    assert "introuvable" in str(erreur.value)
    assert "abcdefghijklmnop" not in str(erreur.value)


async def test_textes_et_logs_masques():
    serveur = Serveur(
        {
            "GET /api/v1/applications/uuid-back/logs": (
                200,
                {
                    "logs": "OPENROUTER_API_KEY=sk-or-v1-abcdefabcdefabcdef1234\nDATABASE_URL=postgres://u:motdepasse@db/x\nok"
                },
            )
        }
    )
    resultat = await serveur.appeler(
        "logs_application", application="backend", lignes=50
    )
    logs = resultat["donnees"]["logs"]
    assert "sk-or-v1" not in logs and "motdepasse" not in logs and "ok" in logs
    assert serveur.requetes[0].url.params["lines"] == "50"
    assert serveur.requetes[0].headers["authorization"] == f"Bearer {COOLIFY}"


async def test_redeployer_exige_la_phrase_exacte():
    serveur = Serveur()
    with pytest.raises(ToolError, match="redeployer backend"):
        await serveur.appeler("redeployer", application="backend", confirmation="oui")
    assert serveur.requetes == []
    await serveur.appeler(
        "redeployer", application="backend", confirmation="redeployer backend"
    )
    requete = serveur.requetes[0]
    assert requete.method == "POST" and requete.url.params["uuid"] == "uuid-back"


async def test_application_non_configuree():
    serveur = Serveur()
    with pytest.raises(ToolError, match="COOLIFY_APP_WORKER"):
        await serveur.appeler("etat_application", application="worker")


async def test_coolify_absent():
    serveur = Serveur(coolify_url="", coolify_jeton="")
    with pytest.raises(ToolError, match="Coolify n'est pas configuré"):
        await serveur.appeler("logs_application", application="backend")


async def test_annotations_des_outils():
    serveur = Serveur()
    outils = {o.name: o for o in await serveur.mcp.list_tools()}
    assert outils["stats"].annotations.read_only_hint is True
    assert outils["bloquer_joueur"].annotations.destructive_hint is True
    assert outils["redeployer"].annotations.destructive_hint is True
    assert len(outils) == 20


def test_https_obligatoire_hors_reseau_local():
    with pytest.raises(ConfigInvalide):
        charger({"MANOIR_API_URL": "http://manoir.exemple.be/api/admin"})
    with pytest.raises(ConfigInvalide):
        charger({"COOLIFY_URL": "http://olbrechts.duckdns.org:52147"})
    assert charger({"COOLIFY_URL": "http://192.168.1.6:8000"}).coolify_url
    assert charger(
        {
            "COOLIFY_URL": "http://olbrechts.duckdns.org:52147",
            "MANOIR_AUTORISER_HTTP": "1",
        }
    ).coolify_url


def test_masquage_des_secrets():
    texte = "Authorization: Bearer abcdefghijklmnopqrstuvwx SECRET_KEY=django-xyz"
    propre = masquer_secrets(texte)
    assert "abcdefghijklmnop" not in propre and "django-xyz" not in propre
