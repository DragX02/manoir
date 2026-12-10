from ninja import Router, Schema

from .paliers import offre

router_tarifs = Router(tags=["tarifs"])


class PalierSchema(Schema):
    code: str
    nom: str
    prix: str
    quota_jour: int
    cout_max_mois: str
    marge: str


class TarifsSchema(Schema):
    jours: int
    appels_mesures: int
    etages_mesures: int
    cout_appel: str
    cout_etage: str | None
    taux_usd_eur: str
    paliers: list[PalierSchema]


@router_tarifs.get("", response=TarifsSchema)
def tarifs(request):
    return offre()
