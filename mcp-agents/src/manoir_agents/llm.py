import json
import os
import time
from typing import Protocol, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from . import mesures
from .skills import charger

M = TypeVar("M", bound=BaseModel)


class ClientLLM(Protocol):
    async def completer(self, systeme: str, utilisateur: str, schema: dict | None = None) -> str: ...


class OpenRouter:
    def __init__(self):
        self.cle = os.environ.get("OPENROUTER_API_KEY", "")
        self.modele = os.environ.get("MANOIR_MODELE", "deepseek/deepseek-v4.1-flash-1017")

    async def completer(self, systeme: str, utilisateur: str, schema: dict | None = None) -> str:
        if schema is None:
            format_reponse = {"type": "json_object"}
        else:
            format_reponse = {"type": "json_schema", "json_schema": {"name": "reponse", "schema": schema, "strict": False}}
        debut = time.monotonic()
        try:
            async with httpx.AsyncClient(timeout=60) as client:
                reponse = await client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={"Authorization": f"Bearer {self.cle}"},
                    json={
                        "model": self.modele,
                        "response_format": format_reponse,
                        "usage": {"include": True},
                        "provider": {"data_collection": "deny", "require_parameters": True},
                        "messages": [
                            {"role": "system", "content": systeme},
                            {"role": "user", "content": utilisateur},
                        ],
                    },
                )
                reponse.raise_for_status()
                corps = reponse.json()
        except httpx.TimeoutException as e:
            self.noter_echec(debut, "delai")
            raise mesures.ErreurFournisseur("delai") from e
        except httpx.HTTPStatusError as e:
            categorie = "credit" if e.response.status_code == 402 else "panne"
            self.noter_echec(debut, categorie)
            raise mesures.ErreurFournisseur(categorie) from e
        except (httpx.HTTPError, ValueError) as e:
            self.noter_echec(debut, "panne")
            raise mesures.ErreurFournisseur("panne") from e
        consommation = corps.get("usage") or {}
        mesures.noter(
            modele=corps.get("model") or self.modele,
            jetons_entree=consommation.get("prompt_tokens") or 0,
            jetons_sortie=consommation.get("completion_tokens") or 0,
            cout=consommation.get("cost") or 0,
            duree_ms=duree_depuis(debut),
            succes=True,
            erreur="",
        )
        return corps["choices"][0]["message"]["content"]

    def noter_echec(self, debut: float, categorie: str) -> None:
        mesures.noter(modele=self.modele, jetons_entree=0, jetons_sortie=0, cout=0, duree_ms=duree_depuis(debut), succes=False, erreur=categorie)


def duree_depuis(debut: float) -> int:
    return int((time.monotonic() - debut) * 1000)


def extraire_json(texte: str) -> dict:
    debut = texte.find("{")
    fin = texte.rfind("}")
    if debut == -1 or fin == -1:
        raise ValueError("pas de JSON dans la reponse")
    return json.loads(texte[debut : fin + 1])


USAGES = {
    "Ambiance": "donjon_carte",
    "Quete": "donjon_quete",
    "Asset": "donjon_asset",
    "TexteItem": "donjon_item",
    "PlanCampagne": "donjon_scenario",
    "Solution": "donjon_solveur",
}


async def generer(client: ClientLLM, role: str, consigne: str, modele: type[M]) -> M:
    mesures.usage.set(USAGES.get(modele.__name__, "donjon"))
    schema = modele.model_json_schema()
    systeme = f"{charger('regles-communes')}\n\nTon role :\n{role}\n\nSchema JSON attendu :\n{json.dumps(schema, ensure_ascii=False)}"
    derniere_erreur = None
    for _ in range(2):
        brut = await client.completer(systeme, consigne, schema)
        try:
            return modele.model_validate(extraire_json(brut))
        except (ValueError, ValidationError) as erreur:
            mesures.rejeter()
            derniere_erreur = erreur
            consigne = f"{consigne}\n\nTa reponse precedente etait invalide : {erreur}. Corrige."
    mesures.echouer("inexploitable")
    raise ValueError(f"sortie LLM invalide : {derniere_erreur}")
