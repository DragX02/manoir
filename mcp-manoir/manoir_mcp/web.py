import hmac
import os
import time
from collections import defaultdict, deque

import uvicorn
from mcp.server.transport_security import TransportSecuritySettings
from starlette.responses import JSONResponse

from .config import ConfigInvalide, charger
from .serveur import creer_serveur

ECHECS_MAX = 10
FENETRE = 60


class GardeJeton:
    def __init__(self, application, jeton):
        if len(jeton) < 32:
            raise ConfigInvalide("MCP_JETON doit faire au moins 32 caractères.")
        self.application = application
        self.jeton = jeton.encode()
        self.echecs = defaultdict(deque)

    def bloque(self, adresse):
        maintenant = time.monotonic()
        echecs = self.echecs[adresse]
        while echecs and maintenant - echecs[0] > FENETRE:
            echecs.popleft()
        return len(echecs) >= ECHECS_MAX

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.application(scope, receive, send)
            return
        if scope["path"] == "/sante":
            await JSONResponse({"ok": True})(scope, receive, send)
            return
        entetes = dict(scope["headers"])
        adresse = (
            entetes.get(b"cf-connecting-ip")
            or entetes.get(b"x-forwarded-for", b"").split(b",")[0].strip()
            or (scope.get("client") or ("?",))[0].encode()
        )
        if self.bloque(adresse):
            await JSONResponse({"detail": "Trop d'essais."}, status_code=429)(
                scope, receive, send
            )
            return
        recu = entetes.get(b"authorization", b"")
        attendu = b"Bearer " + self.jeton
        if not hmac.compare_digest(recu, attendu):
            self.echecs[adresse].append(time.monotonic())
            await JSONResponse(
                {"detail": "Jeton refusé."},
                status_code=401,
                headers={"WWW-Authenticate": "Bearer"},
            )(scope, receive, send)
            return
        await self.application(scope, receive, send)


def creer_application(env=None, transport=None):
    env = os.environ if env is None else env
    hotes = [h.strip() for h in env.get("MCP_HOTES", "").split(",") if h.strip()]
    if not hotes:
        raise ConfigInvalide("MCP_HOTES doit contenir le domaine du MCP.")
    serveur = creer_serveur(charger(env), transport)
    application = serveur.streamable_http_app(
        stateless_http=True,
        json_response=True,
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=hotes + [f"{h}:*" for h in hotes],
            allowed_origins=[f"https://{h}" for h in hotes],
        ),
    )
    return GardeJeton(application, env.get("MCP_JETON", ""))


def main():
    uvicorn.run(
        creer_application(),
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "8000")),
        proxy_headers=True,
        forwarded_allow_ips="*",
        lifespan="on",
    )


if __name__ == "__main__":
    main()
