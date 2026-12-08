from functools import cache
from pathlib import Path

DOSSIER = Path(__file__).parent / "skills"


def lire(nom: str) -> tuple[dict, str]:
    texte = (DOSSIER / nom / "SKILL.md").read_text(encoding="utf-8")
    _, entete, corps = texte.split("---", 2)
    infos = {}
    for ligne in entete.strip().splitlines():
        cle, _, valeur = ligne.partition(":")
        infos[cle.strip()] = valeur.strip()
    return infos, corps.strip()


@cache
def charger(nom: str) -> str:
    return lire(nom)[1]


def lister() -> list[dict]:
    resultat = []
    for dossier in sorted(DOSSIER.iterdir()):
        if (dossier / "SKILL.md").exists():
            infos, _ = lire(dossier.name)
            resultat.append({"nom": infos.get("name", dossier.name), "description": infos.get("description", "")})
    return resultat
