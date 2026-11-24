from contextlib import asynccontextmanager

import httpx
import pytest

from manoir_mcp.config import ConfigInvalide
from manoir_mcp.web import creer_application

JETON = "m" * 40
HOTE = "mcp-manoir.exemple.be"
ENV = {
    "MCP_JETON": JETON,
    "MCP_HOTES": HOTE,
    "MANOIR_API_URL": "https://manoir.test/api/admin",
    "MANOIR_JETON_LECTURE": "l" * 40,
}
INIT = {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
        "protocolVersion": "2025-06-18",
        "capabilities": {},
        "clientInfo": {"name": "test", "version": "1"},
    },
}
ENTETES = {"Accept": "application/json, text/event-stream", "Host": HOTE}


def api_factice(requete):
    return httpx.Response(200, json={"themes": 2})


@asynccontextmanager
async def ouvrir():
    application = creer_application(ENV, httpx.MockTransport(api_factice))
    async with application.application.router.lifespan_context(application.application):
        transport = httpx.ASGITransport(app=application)
        async with httpx.AsyncClient(
            transport=transport, base_url=f"https://{HOTE}"
        ) as c:
            yield c


async def test_sante_sans_jeton():
    async with ouvrir() as client:
        r = await client.get("/sante")
        assert r.status_code == 200 and r.json() == {"ok": True}


async def test_sans_jeton_refuse():
    async with ouvrir() as client:
        r = await client.post("/mcp", json=INIT, headers=ENTETES)
        assert r.status_code == 401


async def test_mauvais_jeton_refuse():
    async with ouvrir() as client:
        r = await client.post(
            "/mcp",
            json=INIT,
            headers={**ENTETES, "Authorization": "Bearer " + "x" * 40},
        )
        assert r.status_code == 401


async def test_trop_d_essais():
    async with ouvrir() as client:
        for _ in range(10):
            await client.post(
                "/mcp", json=INIT, headers={**ENTETES, "Authorization": "Bearer faux"}
            )
        r = await client.post(
            "/mcp", json=INIT, headers={**ENTETES, "Authorization": f"Bearer {JETON}"}
        )
        assert r.status_code == 429


async def test_bon_jeton_et_outil():
    async with ouvrir() as client:
        entetes = {**ENTETES, "Authorization": f"Bearer {JETON}"}
        r = await client.post("/mcp", json=INIT, headers=entetes)
        assert r.status_code == 200
        assert r.json()["result"]["serverInfo"]["name"] == "manoir"
        appel = {
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/call",
            "params": {"name": "stats", "arguments": {}},
        }
        r = await client.post(
            "/mcp",
            json=appel,
            headers={**entetes, "Mcp-Protocol-Version": "2025-06-18"},
        )
        assert '\\"themes\\": 2' in r.text or '"themes": 2' in r.text


async def test_hote_inconnu_refuse():
    async with ouvrir() as client:
        r = await client.post(
            "/mcp",
            json=INIT,
            headers={
                **ENTETES,
                "Host": "attaquant.exemple",
                "Authorization": f"Bearer {JETON}",
            },
        )
        assert r.status_code in (400, 403, 421)


def test_jeton_trop_court():
    with pytest.raises(ConfigInvalide):
        creer_application({**ENV, "MCP_JETON": "court"})


def test_hotes_obligatoires():
    with pytest.raises(ConfigInvalide):
        creer_application({**ENV, "MCP_HOTES": ""})
