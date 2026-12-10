from datetime import date, datetime
from typing import Literal

from ninja import Router, Schema
from ninja.errors import HttpError
from ninja.security import SessionAuth

from . import tableau_admin
from .models import JournalAdmin


class SessionAdmin(SessionAuth):
    def authenticate(self, request, key):
        utilisateur = super().authenticate(request, key)
        if utilisateur and not utilisateur.est_admin:
            raise HttpError(403, "Réservé aux administrateurs.")
        return utilisateur


router_tableau_admin = Router(tags=["tableau admin"], auth=SessionAdmin())


def borner(valeur, plafond):
    return max(1, min(valeur, plafond))


class MesuresSchema(Schema):
    appels: int
    erreurs: int
    taux_erreur: float
    jetons_entree: int
    jetons_sortie: int
    cout: str


class IndicateursSchema(MesuresSchema):
    duree_moyenne_ms: int


class CoutUnitaireSchema(Schema):
    generations: int
    generations_sans_cout: int
    cout_total: str
    cout_moyen: str | None


class CategoriesSchema(Schema):
    delai: int
    panne: int
    credit: int
    inexploitable: int
    format: int


class ResumeSchema(Schema):
    jour: IndicateursSchema
    semaine: IndicateursSchema
    total: IndicateursSchema
    enigme: CoutUnitaireSchema
    theme: CoutUnitaireSchema
    erreurs_jour: CategoriesSchema
    erreurs_semaine: CategoriesSchema


class JourSchema(Schema):
    jour: date
    appels: int
    erreurs: int
    cout: str


class GroupeSchema(MesuresSchema):
    nom: str


class RepartitionSchema(Schema):
    jours: int
    usages: list[GroupeSchema]
    modeles: list[GroupeSchema]


class JoueurSchema(Schema):
    pseudo: str
    palier: str
    appels: int
    cout: str
    part_quota: float


class JoueursSchema(Schema):
    quota: int
    quotas: dict[str, int]
    joueurs: list[JoueurSchema]


class AppelSchema(Schema):
    id: int
    cree_le: datetime
    usage: str
    modele: str
    jetons: int
    cout: str
    duree_ms: int
    succes: bool
    erreur: str


class DemandeSchema(Schema):
    id: int
    cree_le: datetime
    source: str
    raison: str
    pseudo: str | None
    texte: str


class TypeEnStockSchema(Schema):
    type: str
    nom: str
    disponibles: int


class StockSchema(Schema):
    enigmes: list[TypeEnStockSchema]
    themes_visibles: int
    themes_masques: int


@router_tableau_admin.get("/resume", response=ResumeSchema)
def resume(request):
    return tableau_admin.resume()


@router_tableau_admin.get("/couts-par-jour", response=list[JourSchema])
def couts_par_jour(request, jours: int = 14):
    return tableau_admin.couts_par_jour(borner(jours, 31))


@router_tableau_admin.get("/repartition", response=RepartitionSchema)
def repartition(request, jours: int = 30):
    return tableau_admin.repartition(borner(jours, 90))


@router_tableau_admin.get("/joueurs", response=JoueursSchema)
def joueurs(request, limite: int = 10):
    return tableau_admin.consommation_joueurs(borner(limite, 10))


@router_tableau_admin.get("/appels", response=list[AppelSchema])
def appels(request, limite: int = 30, erreurs_seulement: bool = False):
    return tableau_admin.derniers_appels(borner(limite, 100), erreurs_seulement)


@router_tableau_admin.get("/demandes-bloquees", response=list[DemandeSchema])
def demandes_bloquees(request, limite: int = 20):
    return tableau_admin.demandes_recentes(borner(limite, 50))


@router_tableau_admin.get("/stock", response=StockSchema)
def stock(request):
    return tableau_admin.stock()


class ChoixPanneSchema(Schema):
    code: str
    nom: str


class SimulationSchema(Schema):
    panne_simulee: str
    choix: list[ChoixPanneSchema]


class NouvelleSimulationSchema(Schema):
    panne_simulee: Literal["", "delai", "panne", "credit", "inexploitable"]


@router_tableau_admin.get("/simulation", response=SimulationSchema)
def simulation(request):
    return tableau_admin.simulation()


@router_tableau_admin.put("/simulation", response=SimulationSchema)
def simuler(request, donnees: NouvelleSimulationSchema):
    JournalAdmin.objects.create(
        action="simuler_panne_ia",
        cible=donnees.panne_simulee or "aucune",
        details={"par": request.auth.pseudo},
    )
    return tableau_admin.simuler(donnees.panne_simulee)
