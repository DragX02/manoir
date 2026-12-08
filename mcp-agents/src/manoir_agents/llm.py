import json
import os
from typing import Protocol, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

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
        async with httpx.AsyncClient(timeout=60) as client:
            reponse = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {self.cle}"},
                json={
                    "model": self.modele,
                    "response_format": format_reponse,
                    "provider": {"data_collection": "deny", "require_parameters": True},
                    "messages": [
                        {"role": "system", "content": systeme},
                        {"role": "user", "content": utilisateur},
                    ],
                },
            )
            reponse.raise_for_status()
            return reponse.json()["choices"][0]["message"]["content"]


def extraire_json(texte: str) -> dict:
    debut = texte.find("{")
    fin = texte.rfind("}")
    if debut == -1 or fin == -1:
        raise ValueError("pas de JSON dans la reponse")
    return json.loads(texte[debut : fin + 1])


async def generer(client: ClientLLM, role: str, consigne: str, modele: type[M]) -> M:
    schema = modele.model_json_schema()
    systeme = f"{charger('regles-communes')}\n\nTon role :\n{role}\n\nSchema JSON attendu :\n{json.dumps(schema, ensure_ascii=False)}"
    derniere_erreur = None
    for _ in range(2):
        brut = await client.completer(systeme, consigne, schema)
        try:
            return modele.model_validate(extraire_json(brut))
        except (ValueError, ValidationError) as erreur:
            derniere_erreur = erreur
            consigne = f"{consigne}\n\nTa reponse precedente etait invalide : {erreur}. Corrige."
    raise ValueError(f"sortie LLM invalide : {derniere_erreur}")
