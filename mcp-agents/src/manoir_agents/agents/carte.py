from ..carte import generer_labyrinthe
from ..garde import encadrer
from ..llm import ClientLLM, generer
from ..schemas import Ambiance

ROLE = (
    "Agent Carte. Tu donnes une palette de couleurs au donjon et un nom et une description a chaque salle. "
    "Tu ne modifies jamais la liste des salles ni leurs id."
)


async def creer_carte(client: ClientLLM, theme: str, graine: int, nb_sous_boss: int = 3, taille: int = 9) -> dict:
    carte = generer_labyrinthe(taille, taille, graine, nb_sous_boss)
    liste = [{"id": s["id"], "role": s["role"]} for s in carte["salles"]]
    consigne = f"Theme : {encadrer(theme)}. Salles : {liste}. Donne la palette et une entree par salle avec le meme id."
    ambiance = await generer(client, ROLE, consigne, Ambiance)
    textes = {s.id: s for s in ambiance.salles}
    for salle in carte["salles"]:
        texte = textes.get(salle["id"])
        salle["nom"] = texte.nom if texte else salle["role"]
        salle["description"] = texte.description if texte else ""
    carte["palette"] = ambiance.palette.model_dump()
    carte["theme"] = theme
    return carte
