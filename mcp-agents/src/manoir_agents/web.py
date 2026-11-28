import hmac
import os

import uvicorn
from mcp.server.transport_security import TransportSecuritySettings
from starlette.responses import JSONResponse

from .server import mcp


class GardeJeton:
    def __init__(self, application, jeton):
        if len(jeton) < 32:
            raise ValueError("MANOIR_AGENTS_JETON doit faire au moins 32 caracteres.")
        self.application = application
        self.attendu = b"Bearer " + jeton.encode()

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.application(scope, receive, send)
            return
        if scope["path"] == "/sante":
            await JSONResponse({"ok": True})(scope, receive, send)
            return
        recu = dict(scope["headers"]).get(b"authorization", b"")
        if not hmac.compare_digest(recu, self.attendu):
            await JSONResponse({"detail": "Jeton refuse."}, status_code=401, headers={"WWW-Authenticate": "Bearer"})(scope, receive, send)
            return
        await self.application(scope, receive, send)


def creer_application(env=None):
    env = os.environ if env is None else env
    hotes = [h.strip() for h in env.get("MANOIR_AGENTS_HOTES", "").split(",") if h.strip()]
    if not hotes:
        raise ValueError("MANOIR_AGENTS_HOTES doit contenir le domaine du serveur.")
    application = mcp.streamable_http_app(
        stateless_http=True,
        json_response=True,
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=hotes + [f"{h}:*" for h in hotes],
            allowed_origins=[f"https://{h}" for h in hotes],
        ),
    )
    return GardeJeton(application, env.get("MANOIR_AGENTS_JETON", ""))


def main():
    uvicorn.run(creer_application(), host="0.0.0.0", port=int(os.environ.get("PORT", "8100")), proxy_headers=True, forwarded_allow_ips="*", lifespan="on")
