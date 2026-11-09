"""Format commun des erreurs de validation (422) renvoyées par l'API.

Le frontend et les autres endpoints s'appuient sur cette forme unique :
    {"detail": "Données invalides.", "erreurs": {"email": ["…"], "password": ["…"]}}
La clé « general » regroupe les erreurs qui ne concernent aucun champ en particulier.
"""

from ninja import Schema


class ErreurValidationSchema(Schema):
    detail: str
    erreurs: dict[str, list[str]]


def corps_422(erreurs):
    """Construit le corps d'une réponse 422 à partir d'un dictionnaire {champ: [messages]}."""
    return {"detail": "Données invalides.", "erreurs": erreurs}
