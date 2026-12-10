import itertools
import json
import urllib.error
import urllib.request
from decimal import Decimal, InvalidOperation

from django.conf import settings

from .models import AppelIA

numeros = itertools.count(1)
CATEGORIES_IA = ("delai", "panne", "credit", "inexploitable")


class AgentsIndisponibles(Exception):
    def __init__(self, message, categorie="panne", appels=()):
        super().__init__(message)
        self.categorie = categorie
        self.appels = list(appels)


class RefusAgents(Exception):
    def __init__(self, message, appels=()):
        super().__init__(message)
        self.appels = list(appels)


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
        appels = donnees.get("appels_ia") or []
        if donnees.get("categorie") in CATEGORIES_IA:
            raise AgentsIndisponibles(
                str(donnees["erreur"]), donnees["categorie"], appels
            )
        raise RefusAgents(str(donnees["erreur"]), appels)
    return donnees


def entier(valeur):
    try:
        return max(0, int(valeur or 0))
    except (TypeError, ValueError):
        return 0


def montant(valeur):
    try:
        return max(Decimal(0), Decimal(str(valeur or 0)))
    except InvalidOperation:
        return Decimal(0)


def enregistrer_appels(utilisateur, appels):
    if not isinstance(appels, list):
        return
    AppelIA.objects.bulk_create(
        [
            AppelIA(
                utilisateur=utilisateur if getattr(utilisateur, "pk", None) else None,
                usage=str(appel.get("usage") or "donjon")[:30],
                modele=str(appel.get("modele") or "")[:80],
                jetons_entree=entier(appel.get("jetons_entree")),
                jetons_sortie=entier(appel.get("jetons_sortie")),
                cout=montant(appel.get("cout")),
                duree_ms=entier(appel.get("duree_ms")),
                succes=appel.get("succes") is True,
                erreur=str(appel.get("erreur") or "")[:20],
            )
            for appel in appels
            if isinstance(appel, dict)
        ]
    )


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
