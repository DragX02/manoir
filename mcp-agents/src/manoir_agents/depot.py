import hashlib
import json
import os
from datetime import datetime, timezone

from sqlalchemy import JSON, Column, DateTime, Integer, MetaData, String, Table, create_engine, delete, func, insert, select, update

from .garde import normaliser

meta = MetaData()

assets = Table(
    "donjon_asset",
    meta,
    Column("empreinte", String(64), primary_key=True),
    Column("type", String(20), nullable=False),
    Column("cle", JSON, nullable=False),
    Column("asset", JSON, nullable=False),
    Column("utilisations", Integer, nullable=False, default=0),
    Column("cree_le", DateTime(timezone=True), nullable=False),
)

textes_items = Table(
    "donjon_texte_item",
    meta,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("empreinte", String(64), nullable=False, index=True),
    Column("cle", JSON, nullable=False),
    Column("texte", JSON, nullable=False),
    Column("cree_le", DateTime(timezone=True), nullable=False),
)

inventaires = Table(
    "donjon_inventaire",
    meta,
    Column("joueur_id", String(64), primary_key=True),
    Column("contenu", JSON, nullable=False),
    Column("maj_le", DateTime(timezone=True), nullable=False),
)

parties = Table(
    "donjon_partie",
    meta,
    Column("id", String(32), primary_key=True),
    Column("joueur_id", String(64), nullable=False, index=True),
    Column("donnees", JSON, nullable=False),
    Column("cree_le", DateTime(timezone=True), nullable=False),
    Column("maj_le", DateTime(timezone=True), nullable=False),
)

campagnes = Table(
    "donjon_campagne",
    meta,
    Column("joueur_id", String(64), primary_key=True),
    Column("donnees", JSON, nullable=False),
    Column("maj_le", DateTime(timezone=True), nullable=False),
)


def maintenant():
    return datetime.now(timezone.utc)


def empreinte(cle: dict) -> str:
    propre = {k: normaliser(str(v)) for k, v in sorted(cle.items())}
    return hashlib.sha256(json.dumps(propre, sort_keys=True).encode()).hexdigest()


def inventaire_vide() -> dict:
    return {"objets": [], "matieres": {}}


class Depot:
    def __init__(self, url: str | None = None):
        url = url or os.environ.get("MANOIR_AGENTS_DB", "sqlite:///manoir_agents.db")
        self.moteur = create_engine(url.replace("postgres://", "postgresql+psycopg://", 1).replace("postgresql://", "postgresql+psycopg://", 1))
        meta.create_all(self.moteur)

    def lire_asset(self, cle: dict) -> dict | None:
        code = empreinte(cle)
        with self.moteur.begin() as c:
            ligne = c.execute(select(assets.c.asset).where(assets.c.empreinte == code)).first()
            if ligne is None:
                return None
            c.execute(update(assets).where(assets.c.empreinte == code).values(utilisations=assets.c.utilisations + 1))
            return ligne.asset

    def ecrire_asset(self, cle: dict, type_asset: str, asset: dict):
        with self.moteur.begin() as c:
            c.execute(insert(assets).values(empreinte=empreinte(cle), type=type_asset, cle=cle, asset=asset, utilisations=1, cree_le=maintenant()))

    def textes(self, cle: dict) -> list[dict]:
        with self.moteur.begin() as c:
            return [l.texte for l in c.execute(select(textes_items.c.texte).where(textes_items.c.empreinte == empreinte(cle)))]

    def ajouter_texte(self, cle: dict, texte: dict):
        with self.moteur.begin() as c:
            c.execute(insert(textes_items).values(empreinte=empreinte(cle), cle=cle, texte=texte, cree_le=maintenant()))

    def inventaire(self, joueur_id: str) -> dict:
        with self.moteur.begin() as c:
            ligne = c.execute(select(inventaires.c.contenu).where(inventaires.c.joueur_id == joueur_id)).first()
            return ligne.contenu if ligne else inventaire_vide()

    def modifier_inventaire(self, joueur_id: str, changement):
        with self.moteur.begin() as c:
            ligne = c.execute(select(inventaires.c.contenu).where(inventaires.c.joueur_id == joueur_id).with_for_update()).first()
            contenu, resultat = changement(ligne.contenu if ligne else inventaire_vide())
            if ligne:
                c.execute(update(inventaires).where(inventaires.c.joueur_id == joueur_id).values(contenu=contenu, maj_le=maintenant()))
            else:
                c.execute(insert(inventaires).values(joueur_id=joueur_id, contenu=contenu, maj_le=maintenant()))
        return contenu, resultat

    def sauver_inventaire(self, joueur_id: str, contenu: dict):
        with self.moteur.begin() as c:
            existe = c.execute(select(inventaires.c.joueur_id).where(inventaires.c.joueur_id == joueur_id)).first()
            if existe:
                c.execute(update(inventaires).where(inventaires.c.joueur_id == joueur_id).values(contenu=contenu, maj_le=maintenant()))
            else:
                c.execute(insert(inventaires).values(joueur_id=joueur_id, contenu=contenu, maj_le=maintenant()))

    def lire_partie(self, partie_id: str) -> dict:
        with self.moteur.begin() as c:
            ligne = c.execute(select(parties.c.donnees, parties.c.joueur_id).where(parties.c.id == partie_id)).first()
        if ligne is None:
            raise KeyError("partie inconnue")
        return {**ligne.donnees, "joueur_id": ligne.joueur_id}

    def modifier_partie(self, partie_id: str, changement):
        with self.moteur.begin() as c:
            ligne = c.execute(select(parties.c.donnees, parties.c.joueur_id).where(parties.c.id == partie_id).with_for_update()).first()
            if ligne is None:
                raise KeyError("partie inconnue")
            donnees, resultat = changement({**ligne.donnees, "joueur_id": ligne.joueur_id})
            if donnees is not None:
                propres = {k: v for k, v in donnees.items() if k != "joueur_id"}
                c.execute(update(parties).where(parties.c.id == partie_id).values(donnees=propres, maj_le=maintenant()))
        return resultat

    def sauver_partie(self, partie_id: str, joueur_id: str, donnees: dict):
        donnees = {k: v for k, v in donnees.items() if k != "joueur_id"}
        with self.moteur.begin() as c:
            existe = c.execute(select(parties.c.id).where(parties.c.id == partie_id)).first()
            if existe:
                c.execute(update(parties).where(parties.c.id == partie_id).values(donnees=donnees, maj_le=maintenant()))
            else:
                c.execute(insert(parties).values(id=partie_id, joueur_id=joueur_id, donnees=donnees, cree_le=maintenant(), maj_le=maintenant()))

    def campagne(self, joueur_id: str) -> dict | None:
        with self.moteur.begin() as c:
            ligne = c.execute(select(campagnes.c.donnees).where(campagnes.c.joueur_id == joueur_id)).first()
        return ligne.donnees if ligne else None

    def modifier_campagne(self, joueur_id: str, changement):
        with self.moteur.begin() as c:
            ligne = c.execute(select(campagnes.c.donnees).where(campagnes.c.joueur_id == joueur_id).with_for_update()).first()
            donnees, resultat = changement(ligne.donnees if ligne else None)
            if donnees is None:
                return None, resultat
            if ligne:
                c.execute(update(campagnes).where(campagnes.c.joueur_id == joueur_id).values(donnees=donnees, maj_le=maintenant()))
            else:
                c.execute(insert(campagnes).values(joueur_id=joueur_id, donnees=donnees, maj_le=maintenant()))
        return donnees, resultat

    def oublier_joueur(self, joueur_id: str) -> dict:
        with self.moteur.begin() as c:
            nb_parties = c.execute(delete(parties).where(parties.c.joueur_id == joueur_id)).rowcount
            c.execute(delete(inventaires).where(inventaires.c.joueur_id == joueur_id))
            c.execute(delete(campagnes).where(campagnes.c.joueur_id == joueur_id))
        return {"parties": nb_parties}

    def lister_parties(self, limite: int = 50) -> list[dict]:
        with self.moteur.begin() as c:
            lignes = c.execute(select(parties.c.id, parties.c.joueur_id, parties.c.donnees, parties.c.cree_le).order_by(parties.c.cree_le.desc()).limit(limite))
            return [{"id": l.id, "joueur_id": l.joueur_id, "theme": l.donnees["carte"]["theme"], "cree_le": l.cree_le.isoformat()} for l in lignes]

    def stats_cache(self) -> dict:
        with self.moteur.begin() as c:
            nb = c.execute(select(func.count()).select_from(assets)).scalar()
            reutilisations = c.execute(select(func.coalesce(func.sum(assets.c.utilisations), 0))).scalar()
            nb_textes = c.execute(select(func.count()).select_from(textes_items)).scalar()
        return {"assets": nb, "assets_utilisations": reutilisations, "textes_items": nb_textes}
