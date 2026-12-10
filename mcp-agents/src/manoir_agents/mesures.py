from contextvars import ContextVar

releve: ContextVar[dict | None] = ContextVar("releve", default=None)
usage: ContextVar[str] = ContextVar("usage", default="donjon")


class ErreurFournisseur(Exception):
    def __init__(self, categorie: str):
        self.categorie = categorie
        super().__init__(f"fournisseur IA : {categorie}")


def ouvrir():
    return releve.set({"appels": [], "echec": None})


def fermer(jeton) -> dict:
    courant = releve.get() or {"appels": [], "echec": None}
    releve.reset(jeton)
    return courant


def noter(**appel) -> None:
    courant = releve.get()
    if courant is not None:
        courant["appels"].append({"usage": usage.get(), **appel})


def rejeter() -> None:
    courant = releve.get()
    if courant and courant["appels"]:
        courant["appels"][-1].update(succes=False, erreur="rejet")


def echouer(categorie: str) -> None:
    courant = releve.get()
    if courant is not None:
        courant["echec"] = categorie
