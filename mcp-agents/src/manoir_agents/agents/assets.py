from ..garde import encadrer
from ..llm import ClientLLM, generer
from ..regles import CLASSES
from ..schemas import Asset, Palette

ROLE = (
    "Agent Assets. Tu crees des modeles 3D en assemblant des primitives (box, sphere, cylinder, cone, torus, capsule). "
    "1 unite = 1 metre, un personnage mesure environ 1.8, maximum 40 pieces, silhouette lisible de loin. "
    "Tu utilises les couleurs de la palette fournie."
)


async def asset_joueur(client: ClientLLM, classe: str, palette: Palette, style: str = "") -> Asset:
    if classe not in CLASSES:
        raise ValueError(f"classe inconnue : {classe}")
    consigne = f"Cree le personnage joueur de classe {classe}. Palette : {palette.model_dump_json()}. type = personnage."
    if style:
        consigne += f" Style demande par le joueur : {encadrer(style)}"
    return await generer(client, ROLE, consigne, Asset)


async def asset_monstre(client: ClientLLM, nom: str, theme: str, palette: Palette, taille: float = 1.8) -> Asset:
    consigne = f"Cree le monstre {encadrer(nom)} pour le theme {encadrer(theme)}, hauteur environ {taille}. Palette : {palette.model_dump_json()}. type = monstre."
    return await generer(client, ROLE, consigne, Asset)


async def asset_objet(client: ClientLLM, type_objet: str, nom: str, palette: Palette) -> Asset:
    if type_objet not in ("arme", "armure", "potion"):
        raise ValueError("type_objet : arme, armure ou potion")
    consigne = f"Cree l'objet {encadrer(nom)} de type {type_objet}, sans aura. Palette : {palette.model_dump_json()}. type = {type_objet}."
    return await generer(client, ROLE, consigne, Asset)
