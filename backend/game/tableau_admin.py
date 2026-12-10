from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db.models import Avg, Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from .enigmes.catalogue import NOMS, TYPES_CONNUS
from .enigmes.mecaniques import MECANIQUES
from .models import AppelIA, DemandeBloquee, EnigmeStockee, ReglageIA, Theme
from .paliers import paliers

CATEGORIES_ERREUR = {
    "delai": ["delai"],
    "panne": ["panne"],
    "credit": ["credit"],
    "inexploitable": ["rejet", "coupee", "inexploitable"],
    "format": ["format"],
}

LONGUEUR_TEXTE_BLOQUE = 80

MESURES = {
    "appels": Count("id"),
    "erreurs": Count("id", filter=Q(succes=False)),
    "entree": Sum("jetons_entree"),
    "sortie": Sum("jetons_sortie"),
    "depense": Sum("cout"),
}


def montant(valeur):
    return str((valeur or Decimal(0)).quantize(Decimal("0.000001")))


def proportion(partie, total):
    return round(partie / total, 4) if total else 0.0


def depuis(jours):
    return AppelIA.objects.filter(cree_le__gte=timezone.now() - timedelta(days=jours))


def mesurer(valeurs):
    return {
        "appels": valeurs["appels"],
        "erreurs": valeurs["erreurs"],
        "taux_erreur": proportion(valeurs["erreurs"], valeurs["appels"]),
        "jetons_entree": valeurs["entree"] or 0,
        "jetons_sortie": valeurs["sortie"] or 0,
        "cout": montant(valeurs["depense"]),
    }


def indicateurs(appels):
    valeurs = appels.aggregate(**MESURES, duree=Avg("duree_ms"))
    return {**mesurer(valeurs), "duree_moyenne_ms": round(valeurs["duree"] or 0)}


def cout_unitaire(usage):
    valeurs = AppelIA.objects.filter(usage=usage).aggregate(
        depense=Sum("cout"),
        generations=Count("id", filter=Q(succes=True)),
        sans_cout=Count("id", filter=Q(succes=True, cout=0)),
    )
    generations = valeurs["generations"]
    depense = valeurs["depense"] or Decimal(0)
    return {
        "generations": generations,
        "generations_sans_cout": valeurs["sans_cout"],
        "cout_total": montant(depense),
        "cout_moyen": montant(depense / generations) if generations else None,
    }


def erreurs_par_categorie(appels):
    return appels.aggregate(
        **{
            categorie: Count("id", filter=Q(succes=False, erreur__in=valeurs))
            for categorie, valeurs in CATEGORIES_ERREUR.items()
        }
    )


def resume():
    return {
        "jour": indicateurs(depuis(1)),
        "semaine": indicateurs(depuis(7)),
        "total": indicateurs(AppelIA.objects.all()),
        "enigme": cout_unitaire("enigme"),
        "theme": cout_unitaire("theme"),
        "erreurs_jour": erreurs_par_categorie(depuis(1)),
        "erreurs_semaine": erreurs_par_categorie(depuis(7)),
    }


def couts_par_jour(jours):
    aujourdhui = timezone.localdate()
    dates = [aujourdhui - timedelta(days=recul) for recul in range(jours - 1, -1, -1)]
    groupes = (
        AppelIA.objects.filter(cree_le__date__gte=dates[0])
        .annotate(jour=TruncDate("cree_le"))
        .values("jour")
        .annotate(**MESURES)
        .order_by("jour")
    )
    par_date = {groupe["jour"]: groupe for groupe in groupes}
    vide = {"appels": 0, "erreurs": 0, "depense": None}
    return [
        {
            "jour": date,
            "appels": par_date.get(date, vide)["appels"],
            "erreurs": par_date.get(date, vide)["erreurs"],
            "cout": montant(par_date.get(date, vide)["depense"]),
        }
        for date in dates
    ]


def regrouper(appels, champ):
    groupes = appels.values(champ).annotate(**MESURES).order_by("-depense", champ)
    return [{"nom": groupe[champ], **mesurer(groupe)} for groupe in groupes]


def repartition(jours):
    appels = depuis(jours)
    return {
        "jours": jours,
        "usages": regrouper(appels, "usage"),
        "modeles": regrouper(appels, "modele"),
    }


def consommation_joueurs(limite):
    quotas = {palier["code"]: palier["quota"] for palier in paliers()}
    groupes = (
        depuis(1)
        .filter(utilisateur__isnull=False)
        .values("utilisateur_id", "utilisateur__pseudo", "utilisateur__palier")
        .annotate(appels=Count("id"), depense=Sum("cout"))
        .order_by("-appels", "-depense", "utilisateur_id")
    )
    joueurs = []
    for groupe in groupes[:limite]:
        quota = quotas.get(groupe["utilisateur__palier"], settings.IA_QUOTA_JOUR)
        joueurs.append(
            {
                "pseudo": groupe["utilisateur__pseudo"],
                "palier": groupe["utilisateur__palier"],
                "appels": groupe["appels"],
                "cout": montant(groupe["depense"]),
                "part_quota": proportion(groupe["appels"], quota) if quota else 1.0,
            }
        )
    return {"quota": settings.IA_QUOTA_JOUR, "quotas": quotas, "joueurs": joueurs}


def simulation():
    return {
        "panne_simulee": ReglageIA.courant().panne_simulee,
        "choix": [{"code": code, "nom": nom} for code, nom in ReglageIA.PANNES],
    }


def simuler(categorie):
    reglage = ReglageIA.courant()
    reglage.panne_simulee = categorie
    reglage.save()
    return simulation()


def derniers_appels(limite, erreurs_seulement):
    appels = AppelIA.objects.order_by("-cree_le", "-id")
    if erreurs_seulement:
        appels = appels.filter(succes=False)
    return [
        {
            "id": appel.id,
            "cree_le": appel.cree_le,
            "usage": appel.usage,
            "modele": appel.modele,
            "jetons": appel.jetons_entree + appel.jetons_sortie,
            "cout": montant(appel.cout),
            "duree_ms": appel.duree_ms,
            "succes": appel.succes,
            "erreur": appel.erreur,
        }
        for appel in appels[:limite]
    ]


def tronquer(texte):
    if len(texte) <= LONGUEUR_TEXTE_BLOQUE:
        return texte
    return texte[: LONGUEUR_TEXTE_BLOQUE - 1] + "…"


def demandes_recentes(limite):
    demandes = DemandeBloquee.objects.select_related("utilisateur").order_by(
        "-cree_le", "-id"
    )
    return [
        {
            "id": demande.id,
            "cree_le": demande.cree_le,
            "source": demande.source,
            "raison": demande.raison,
            "pseudo": demande.utilisateur.pseudo if demande.utilisateur else None,
            "texte": tronquer(demande.texte),
        }
        for demande in demandes[:limite]
    ]


def stock():
    disponibles = dict(
        EnigmeStockee.objects.filter(retiree=False, theme__masque=False)
        .values_list("type")
        .annotate(nombre=Count("id"))
        .order_by("type")
    )
    return {
        "enigmes": [
            {
                "type": type_enigme,
                "nom": NOMS.get(type_enigme, MECANIQUES[type_enigme].nom),
                "disponibles": disponibles.get(type_enigme, 0),
            }
            for type_enigme in TYPES_CONNUS
        ],
        "themes_visibles": Theme.objects.filter(masque=False).count(),
        "themes_masques": Theme.objects.filter(masque=True).count(),
    }
