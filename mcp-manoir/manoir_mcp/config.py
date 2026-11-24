import os
from dataclasses import dataclass, field
from ipaddress import ip_address
from urllib.parse import urlparse

APPLICATIONS = ("backend", "frontend", "worker")


class ConfigInvalide(Exception):
    pass


def adresse_locale(hote):
    if hote in ("localhost", "127.0.0.1", "::1") or "." not in hote:
        return True
    try:
        return ip_address(hote).is_private
    except ValueError:
        return False


def verifier_url(nom, url, autoriser_http):
    if not url:
        return ""
    analyse = urlparse(url)
    if analyse.scheme not in ("http", "https") or not analyse.hostname:
        raise ConfigInvalide(f"{nom} n'est pas une URL valide.")
    if analyse.scheme == "http" and not (
        autoriser_http or adresse_locale(analyse.hostname)
    ):
        raise ConfigInvalide(
            f"{nom} doit être en https : un jeton enverrait sinon en clair sur Internet."
        )
    return url.rstrip("/")


@dataclass
class Config:
    api_url: str
    jeton_lecture: str
    jeton_ecriture: str
    coolify_url: str
    coolify_jeton: str
    applications: dict[str, str] = field(default_factory=dict)
    delai: float = 180.0

    @property
    def ecriture_active(self):
        return bool(self.jeton_ecriture)

    @property
    def coolify_actif(self):
        return bool(self.coolify_url and self.coolify_jeton)


def charger(env=None):
    env = os.environ if env is None else env
    autoriser_http = env.get("MANOIR_AUTORISER_HTTP", "").lower() in (
        "1",
        "true",
        "oui",
    )
    return Config(
        api_url=verifier_url(
            "MANOIR_API_URL",
            env.get("MANOIR_API_URL", "https://manoir.olbrechts.cloud/api/admin"),
            autoriser_http,
        ),
        jeton_lecture=env.get("MANOIR_JETON_LECTURE", ""),
        jeton_ecriture=env.get("MANOIR_JETON_ECRITURE", ""),
        coolify_url=verifier_url(
            "COOLIFY_URL", env.get("COOLIFY_URL", ""), autoriser_http
        ),
        coolify_jeton=env.get("COOLIFY_JETON", ""),
        applications={
            nom: env[f"COOLIFY_APP_{nom.upper()}"]
            for nom in APPLICATIONS
            if env.get(f"COOLIFY_APP_{nom.upper()}")
        },
        delai=float(env.get("MANOIR_DELAI", "180")),
    )
