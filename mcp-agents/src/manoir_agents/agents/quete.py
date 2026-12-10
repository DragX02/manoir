from ..garde import encadrer, normaliser
from ..llm import ClientLLM, generer
from ..schemas import Quete
from ..skills import charger

ROLE = charger("quete")


async def creer_quete(client: ClientLLM, carte: dict, contexte: str = "") -> dict:
    sous_boss = [s for s in carte["salles"] if s["role"] == "sous_boss"]
    salles = [{"id": s["id"], "nom": s.get("nom", "")} for s in sous_boss]
    consigne = f"Theme : {encadrer(carte['theme'])}. Salles des sous-boss : {salles}. Un indice par salle, salle_id identique."
    if contexte:
        consigne = f"{consigne}\n{contexte}"
    quete = await generer(client, ROLE, consigne, Quete)
    ids = {s["id"] for s in sous_boss}
    if {i.salle_id for i in quete.indices} != ids:
        raise ValueError("les indices ne correspondent pas aux salles des sous-boss")
    donnees = quete.model_dump()
    if any(c in str(donnees) for c in "<>"):
        raise ValueError("la quete contient des balises")
    if normaliser(quete.reponse) and normaliser(quete.reponse) in normaliser(quete.enigme):
        raise ValueError("l'enigme contient sa reponse")
    donnees["reponse"] = normaliser(quete.reponse)
    return donnees


def version_joueur(quete: dict) -> dict:
    return {
        "titre": quete["titre"],
        "intro": quete["intro"],
        "boss": quete["boss"],
        "enigme": quete["enigme"],
        "items_cles": [i["item_cle"] for i in quete["indices"]],
    }


def indice_pour_salle(quete: dict, salle_id: str) -> dict | None:
    for indice in quete["indices"]:
        if indice["salle_id"] == salle_id:
            return {
                "sous_boss": indice["sous_boss"],
                "texte": indice["texte"],
                "item_cle": indice["item_cle"],
                "dilemme": indice.get("dilemme"),
                "options": {"a": indice.get("option_a"), "b": indice.get("option_b")} if indice.get("dilemme") else None,
            }
    return None


def verifier_sortie(quete: dict, reponse: str | None = None, items_deposes: list[str] | None = None) -> bool:
    if reponse is not None and normaliser(reponse) == quete["reponse"]:
        return True
    if items_deposes is not None:
        attendus = {normaliser(i["item_cle"]) for i in quete["indices"]}
        return attendus <= {normaliser(i) for i in items_deposes}
    return False


def fouiller_cache(carte: dict, salle_id: str, deja_fouillees: set[str]) -> dict | None:
    for salle in carte["salles"]:
        if salle["id"] == salle_id and salle["role"] == "cache":
            if salle_id in deja_fouillees:
                return {"vide": True}
            deja_fouillees.add(salle_id)
            return {"vide": False, "etoffe": salle["etoffe"]}
    return None
