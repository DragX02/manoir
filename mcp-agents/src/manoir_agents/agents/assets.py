from ..depot import Depot
from ..garde import encadrer, verifier_texte
from ..llm import ClientLLM, generer
from ..regles import CLASSES
from ..schemas import Asset, Palette

ROLE = (
    "Agent Assets. Tu crees des modeles 3D en assemblant des primitives (box, sphere, cylinder, cone, torus, capsule). "
    "1 unite = 1 metre, un personnage mesure environ 1.8, maximum 40 pieces, silhouette lisible de loin. "
    "Tu utilises les couleurs de la palette fournie."
)


async def obtenir(client: ClientLLM, depot: Depot, cle: dict, consigne: str) -> tuple[Asset, bool]:
    en_cache = depot.lire_asset(cle)
    if en_cache is not None:
        return Asset.model_validate(en_cache), True
    asset = await generer(client, ROLE, consigne, Asset)
    depot.ecrire_asset(cle, asset.type, asset.model_dump())
    return asset, False


async def asset_joueur(client: ClientLLM, depot: Depot, classe: str, theme: str, palette: Palette, style: str = "") -> tuple[Asset, bool]:
    if classe not in CLASSES:
        raise ValueError(f"classe inconnue : {classe}")
    style = verifier_texte(style) if style else ""
    cle = {"type": "personnage", "classe": classe, "theme": theme, "style": style}
    consigne = f"Cree le personnage joueur de classe {classe}. Palette : {palette.model_dump_json()}. type = personnage."
    if style:
        consigne += f" Style demande par le joueur : {encadrer(style)}"
    return await obtenir(client, depot, cle, consigne)


async def asset_monstre(client: ClientLLM, depot: Depot, nom: str, theme: str, palette: Palette, taille: float = 1.8) -> tuple[Asset, bool]:
    cle = {"type": "monstre", "nom": verifier_texte(nom), "theme": theme, "taille": round(taille, 1)}
    consigne = f"Cree le monstre {encadrer(nom)} pour le theme {encadrer(theme)}, hauteur environ {taille}. Palette : {palette.model_dump_json()}. type = monstre."
    return await obtenir(client, depot, cle, consigne)


async def asset_objet(client: ClientLLM, depot: Depot, type_objet: str, nom: str, theme: str, palette: Palette) -> tuple[Asset, bool]:
    if type_objet not in ("arme", "armure", "potion"):
        raise ValueError("type_objet : arme, armure ou potion")
    cle = {"type": type_objet, "nom": verifier_texte(nom), "theme": theme}
    consigne = f"Cree l'objet {encadrer(nom)} de type {type_objet}, sans aura. Palette : {palette.model_dump_json()}. type = {type_objet}."
    return await obtenir(client, depot, cle, consigne)
