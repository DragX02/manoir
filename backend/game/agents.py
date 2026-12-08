import itertools
import json
import urllib.error
import urllib.request

from django.conf import settings

numeros = itertools.count(1)


class AgentsIndisponibles(Exception):
    pass


class RefusAgents(Exception):
    pass


def lire_corps(type_contenu, texte):
    if "text/event-stream" in type_contenu:
        for ligne in texte.splitlines():
            if ligne.startswith("data:"):
                return json.loads(ligne[5:])
        raise AgentsIndisponibles("flux vide")
    return json.loads(texte)


def resultat_de(corps):
    if "error" in corps:
        raise AgentsIndisponibles(str(corps["error"].get("message", "erreur")))
    resultat = corps.get("result") or {}
    textes = [
        c.get("text", "")
        for c in resultat.get("content", [])
        if c.get("type") == "text"
    ]
    if resultat.get("isError"):
        raise AgentsIndisponibles(" ".join(textes) or "erreur de l'outil")
    donnees = resultat.get("structuredContent")
    if donnees is None:
        try:
            donnees = json.loads(textes[0]) if textes else {}
        except json.JSONDecodeError as erreur:
            raise AgentsIndisponibles("réponse illisible") from erreur
    if isinstance(donnees, dict) and set(donnees) == {"result"}:
        donnees = donnees["result"]
    if isinstance(donnees, dict) and "erreur" in donnees:
        raise RefusAgents(str(donnees["erreur"]))
    return donnees


def envoyer(corps):
    requete = urllib.request.Request(
        settings.MANOIR_AGENTS_URL,
        data=json.dumps(corps).encode(),
        method="POST",
        headers={
            "Authorization": f"Bearer {settings.MANOIR_AGENTS_JETON}",
            "Content-Type": "application/json",
            "Accept": "application/json, text/event-stream",
        },
    )
    try:
        with urllib.request.urlopen(
            requete, timeout=settings.MANOIR_AGENTS_DELAI
        ) as reponse:
            return reponse.headers.get("Content-Type", ""), reponse.read().decode()
    except (urllib.error.URLError, TimeoutError, OSError) as erreur:
        raise AgentsIndisponibles(str(erreur)) from erreur


def appeler_agent(outil, **arguments):
    if not settings.MANOIR_AGENTS_URL:
        raise AgentsIndisponibles("MANOIR_AGENTS_URL n'est pas configuré")
    type_contenu, texte = envoyer(
        {
            "jsonrpc": "2.0",
            "id": next(numeros),
            "method": "tools/call",
            "params": {"name": outil, "arguments": arguments},
        }
    )
    try:
        corps = lire_corps(type_contenu, texte)
    except json.JSONDecodeError as erreur:
        raise AgentsIndisponibles("réponse illisible") from erreur
    return resultat_de(corps)
