import httpx

from .config import Config
from .securite import masquer_secrets


class ErreurOutil(Exception):
    pass


MESSAGES = {
    401: "Jeton refusé ou limite de requêtes atteinte.",
    402: "Quota ou crédit IA épuisé.",
    403: "Accès interdit.",
    404: "Élément introuvable.",
    429: "Trop de requêtes, réessaie dans une minute.",
    503: "L'IA ou le serveur est indisponible.",
    504: "L'IA a mis trop de temps à répondre.",
}


def message_erreur(reponse):
    try:
        detail = reponse.json().get("detail") or reponse.json().get("message")
    except ValueError:
        detail = None
    base = MESSAGES.get(reponse.status_code, f"Erreur HTTP {reponse.status_code}.")
    if isinstance(detail, str) and detail:
        return masquer_secrets(f"{base} {detail[:300]}")
    return base


class Clients:
    def __init__(self, config: Config, transport=None):
        self.config = config
        self.transport = transport

    def _client(self, base, jeton):
        return httpx.AsyncClient(
            base_url=base,
            headers={"Authorization": f"Bearer {jeton}", "Accept": "application/json"},
            timeout=self.config.delai,
            transport=self.transport,
            follow_redirects=False,
        )

    async def _envoyer(self, base, jeton, methode, chemin, **options):
        try:
            async with self._client(base, jeton) as client:
                reponse = await client.request(methode, chemin, **options)
        except httpx.TimeoutException as erreur:
            raise ErreurOutil("Le serveur a mis trop de temps à répondre.") from erreur
        except httpx.HTTPError as erreur:
            raise ErreurOutil("Impossible de joindre le serveur.") from erreur
        if reponse.status_code >= 400:
            raise ErreurOutil(message_erreur(reponse))
        return reponse.json()

    async def lire(self, chemin, params=None):
        jeton = self.config.jeton_lecture or self.config.jeton_ecriture
        if not jeton:
            raise ErreurOutil("MANOIR_JETON_LECTURE n'est pas configuré.")
        params = {k: v for k, v in (params or {}).items() if v is not None}
        return await self._envoyer(
            self.config.api_url, jeton, "GET", chemin, params=params
        )

    async def ecrire(self, chemin, corps):
        if not self.config.ecriture_active:
            raise ErreurOutil(
                "Écriture désactivée : MANOIR_JETON_ECRITURE n'est pas configuré."
            )
        return await self._envoyer(
            self.config.api_url, self.config.jeton_ecriture, "POST", chemin, json=corps
        )

    def uuid_de(self, application):
        if not self.config.coolify_actif:
            raise ErreurOutil(
                "Coolify n'est pas configuré (COOLIFY_URL, COOLIFY_JETON)."
            )
        uuid = self.config.applications.get(application)
        if not uuid:
            raise ErreurOutil(
                f"Application « {application} » inconnue : ajoute COOLIFY_APP_{application.upper()}."
            )
        return uuid

    async def coolify(self, methode, chemin, params=None):
        return await self._envoyer(
            f"{self.config.coolify_url}/api/v1",
            self.config.coolify_jeton,
            methode,
            chemin,
            params=params,
        )
