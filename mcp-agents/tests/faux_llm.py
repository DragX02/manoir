import json


class FauxLLM:
    def __init__(self, reponses: list):
        self.reponses = list(reponses)
        self.appels = []

    async def completer(self, systeme: str, utilisateur: str, schema: dict | None = None) -> str:
        self.appels.append((systeme, utilisateur))
        reponse = self.reponses.pop(0)
        return reponse if isinstance(reponse, str) else json.dumps(reponse)
