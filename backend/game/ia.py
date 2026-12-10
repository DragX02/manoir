import logging
import time
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.utils import timezone
from openai import APIConnectionError, APIStatusError, APITimeoutError, OpenAI
from pydantic import ValidationError

from .models import AppelIA, ReglageIA
from .paliers import quota_de

URL_OPENROUTER = "https://openrouter.ai/api/v1"

journal_ia = logging.getLogger("game.ia")

MESSAGES = {
    "delai": "L'IA met trop de temps à répondre. Réessaie.",
    "panne": "L'IA est indisponible pour le moment. Réessaie dans un instant.",
    "credit": "Ton quota de générations est épuisé pour aujourd'hui.",
    "inexploitable": "L'IA a produit une réponse illisible. Réessaie.",
}

CLES_RETIREES = {
    "title",
    "maxLength",
    "minLength",
    "maxItems",
    "minItems",
    "description",
    "pattern",
}


class ErreurIA(Exception):
    def __init__(self, categorie):
        self.categorie = categorie
        super().__init__(MESSAGES[categorie])


class FormatRefuse(Exception):
    pass


OLLAMA = "ollama"
OPENROUTER = "openrouter"


def url_ollama(url):
    url = url.rstrip("/")
    return url if url.endswith("/v1") else f"{url}/v1"


def entetes_ollama():
    entetes = {}
    if settings.OLLAMA_CLIENT_ID:
        entetes[settings.OLLAMA_ENTETE_ID] = settings.OLLAMA_CLIENT_ID
    if settings.OLLAMA_CLIENT_SECRET:
        entetes[settings.OLLAMA_ENTETE_SECRET] = settings.OLLAMA_CLIENT_SECRET
    return entetes


def creer_client(fournisseur=OPENROUTER):
    entetes = None
    if fournisseur == OLLAMA:
        url, cle = url_ollama(settings.OLLAMA_URL), "ollama"
        entetes = entetes_ollama() or None
    else:
        url, cle = URL_OPENROUTER, settings.OPENROUTER_API_KEY
    return OpenAI(
        base_url=url,
        api_key=cle,
        default_headers=entetes,
        timeout=settings.IA_DELAI_SECONDES,
        max_retries=0,
    )


def quota_atteint(utilisateur):
    depuis = timezone.now() - timedelta(days=1)
    return AppelIA.objects.filter(
        utilisateur=utilisateur, cree_le__gte=depuis
    ).count() >= quota_de(utilisateur)


def panne_simulee():
    return (
        ReglageIA.objects.filter(pk=1).values_list("panne_simulee", flat=True).first()
        or ""
    )


def simuler_panne(utilisateur, usage, modele):
    categorie = panne_simulee()
    if categorie:
        AppelIA.objects.create(
            utilisateur=utilisateur if getattr(utilisateur, "pk", None) else None,
            usage=usage,
            modele=modele,
            erreur=categorie,
        )
        raise ErreurIA(categorie)


def verifier_quota(utilisateur):
    if quota_atteint(utilisateur):
        raise ErreurIA("credit")


def simplifier(schema):
    if isinstance(schema, dict):
        resultat = {}
        for cle, valeur in schema.items():
            if cle == "properties" and isinstance(valeur, dict):
                resultat[cle] = {
                    nom: simplifier(champ) for nom, champ in valeur.items()
                }
            elif cle not in CLES_RETIREES:
                resultat[cle] = simplifier(valeur)
        return resultat
    if isinstance(schema, list):
        return [simplifier(valeur) for valeur in schema]
    return schema


def format_reponse(schema, strict):
    if not strict:
        return {"type": "json_object"}
    return {
        "type": "json_schema",
        "json_schema": {
            "name": schema.__name__,
            "strict": True,
            "schema": simplifier(schema.model_json_schema()),
        },
    }


def extraire_json(texte):
    debut = texte.find("{")
    fin = texte.rfind("}")
    if debut == -1 or fin < debut:
        return texte
    return texte[debut : fin + 1]


def categorie_de(erreur):
    if isinstance(erreur, APITimeoutError):
        return "delai"
    if isinstance(erreur, APIStatusError) and erreur.status_code == 402:
        return "credit"
    return "panne"


def appeler(
    client,
    messages,
    schema,
    strict,
    usage,
    modele,
    max_jetons,
    utilisateur,
    fournisseur=OPENROUTER,
):
    journal = AppelIA(utilisateur=utilisateur, usage=usage, modele=modele)
    debut = time.monotonic()
    extra = {}
    if fournisseur == OPENROUTER:
        extra["extra_body"] = {
            "usage": {"include": True},
            "provider": {"data_collection": "deny", "require_parameters": True},
        }
    try:
        reponse = client.chat.completions.create(
            model=modele,
            messages=messages,
            response_format=format_reponse(schema, strict),
            max_tokens=max_jetons,
            temperature=0.9,
            **extra,
        )
    except APIStatusError as erreur:
        if strict and erreur.status_code in (400, 404):
            journal.erreur = "format"
            raise FormatRefuse from erreur
        journal.erreur = categorie_de(erreur)
        raise ErreurIA(journal.erreur) from erreur
    except (APITimeoutError, APIConnectionError) as erreur:
        journal.erreur = categorie_de(erreur)
        raise ErreurIA(journal.erreur) from erreur
    finally:
        journal.duree_ms = int((time.monotonic() - debut) * 1000)
        if journal.erreur:
            journal.save()
    if reponse.usage:
        journal.jetons_entree = reponse.usage.prompt_tokens or 0
        journal.jetons_sortie = reponse.usage.completion_tokens or 0
        journal.cout = Decimal(str((reponse.usage.model_extra or {}).get("cost") or 0))
    choix = reponse.choices[0]
    if choix.finish_reason == "length":
        journal.erreur = "coupee"
        journal.save()
        journal_ia.warning("Réponse coupée (%s jetons max) pour %s", max_jetons, usage)
        raise ErreurIA("inexploitable")
    journal.succes = True
    journal.save()
    return choix.message.content or "", journal


def generer_json(
    schema,
    systeme,
    consigne,
    usage,
    modele,
    max_jetons,
    utilisateur=None,
    verifier=None,
    essais=3,
    fournisseur=OPENROUTER,
):
    simuler_panne(utilisateur, usage, modele)
    if fournisseur == OPENROUTER and not settings.OPENROUTER_API_KEY:
        raise ErreurIA("panne")
    client = creer_client(fournisseur)
    messages = [
        {"role": "system", "content": systeme},
        {"role": "user", "content": consigne},
    ]
    strict = True
    for _ in range(essais):
        try:
            texte, journal = appeler(
                client,
                messages,
                schema,
                strict,
                usage,
                modele,
                max_jetons,
                utilisateur,
                fournisseur,
            )
        except FormatRefuse:
            strict = False
            texte, journal = appeler(
                client,
                messages,
                schema,
                strict,
                usage,
                modele,
                max_jetons,
                utilisateur,
                fournisseur,
            )
        try:
            objet = schema.model_validate_json(extraire_json(texte))
            problemes = verifier(objet) if verifier else []
        except ValidationError as erreur:
            problemes = [
                f"{'.'.join(map(str, e['loc']))} : {e['msg']}" for e in erreur.errors()
            ]
        if not problemes:
            return objet
        journal.succes = False
        journal.erreur = "rejet"
        journal.save()
        journal_ia.warning("Réponse rejetée pour %s : %s", usage, " | ".join(problemes))
        messages += [
            {"role": "assistant", "content": texte},
            {
                "role": "user",
                "content": "Ta réponse ne respecte pas les règles :\n- "
                + "\n- ".join(problemes)
                + "\nRenvoie le JSON complet corrigé.",
            },
        ]
    raise ErreurIA("inexploitable")
