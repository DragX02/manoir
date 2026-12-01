from ..depot import Depot
from ..garde import encadrer, verifier_texte
from ..llm import ClientLLM, generer
from ..schemas import Asset, Palette
from ..skills import charger

ROLE = charger("assets")


async def obtenir(client: ClientLLM, depot: Depot, cle: dict, consigne: str) -> tuple[Asset, bool]:
    en_cache = depot.lire_asset(cle)
    if en_cache is not None:
        return Asset.model_validate(en_cache), True
    asset = await generer(client, ROLE, consigne, Asset)
    depot.ecrire_asset(cle, asset.type, asset.model_dump())
    return asset, False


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
