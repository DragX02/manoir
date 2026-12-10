from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db.models import Count, Q, Sum
from django.utils import timezone

from .models import AppelIA, PartieDonjon

JOURS_MESURES = 30
JOURS_PAR_MOIS = 30


def paliers():
    return [
        {
            "code": "gratuit",
            "nom": "Gratuit",
            "prix": Decimal(0),
            "quota": settings.IA_QUOTA_JOUR,
        },
        {
            "code": "aventurier",
            "nom": "Aventurier",
            "prix": Decimal(settings.PRIX_AVENTURIER),
            "quota": settings.IA_QUOTA_AVENTURIER,
        },
        {
            "code": "legende",
            "nom": "Légende",
            "prix": Decimal(settings.PRIX_LEGENDE),
            "quota": settings.IA_QUOTA_LEGENDE,
        },
    ]


def quota_de(utilisateur):
    code = getattr(utilisateur, "palier", "gratuit")
    tous = paliers()
    return next((p["quota"] for p in tous if p["code"] == code), tous[0]["quota"])


def arrondir(valeur, chiffres="0.01"):
    return valeur.quantize(Decimal(chiffres), rounding=ROUND_HALF_UP)


def mesures(jours=JOURS_MESURES):
    depuis = timezone.now() - timedelta(days=jours)
    appels = AppelIA.objects.filter(cree_le__gte=depuis)
    valeurs = appels.aggregate(
        payants=Count("id", filter=Q(cout__gt=0)),
        depense=Sum("cout"),
        donjon=Sum("cout", filter=Q(usage__startswith="donjon")),
    )
    etages = PartieDonjon.objects.filter(cree_le__gte=depuis).count()
    payants = valeurs["payants"]
    depense = valeurs["depense"] or Decimal(0)
    if payants:
        cout_appel = depense / payants
    else:
        cout_appel = Decimal(settings.COUT_APPEL_PAR_DEFAUT)
    donjon = valeurs["donjon"] or Decimal(0)
    return {
        "jours": jours,
        "appels_mesures": payants,
        "cout_appel_usd": cout_appel,
        "cout_etage_usd": donjon / etages if etages else None,
        "etages": etages,
    }


def offre():
    releve = mesures()
    taux = Decimal(settings.TAUX_USD_EUR)
    cout_appel = releve["cout_appel_usd"] * taux
    lignes = []
    for palier in paliers():
        cout_max = palier["quota"] * JOURS_PAR_MOIS * cout_appel
        lignes.append(
            {
                "code": palier["code"],
                "nom": palier["nom"],
                "prix": str(arrondir(palier["prix"])),
                "quota_jour": palier["quota"],
                "cout_max_mois": str(arrondir(cout_max)),
                "marge": str(arrondir(palier["prix"] - cout_max)),
            }
        )
    cout_etage = releve["cout_etage_usd"]
    return {
        "jours": releve["jours"],
        "appels_mesures": releve["appels_mesures"],
        "etages_mesures": releve["etages"],
        "cout_appel": str(arrondir(cout_appel, "0.000001")),
        "cout_etage": None
        if cout_etage is None
        else str(arrondir(cout_etage * taux, "0.0001")),
        "taux_usd_eur": str(taux),
        "paliers": lignes,
    }
