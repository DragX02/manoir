import hmac
from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.core.cache import cache
from django.db.models import Count, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema, Status
from ninja.security import HttpBearer
from pydantic import Field

from accounts.models import User

from .enigmes.catalogue import TYPES_CONNUS
from .enigmes.stock import fabriquer, precharger
from .ia import ErreurIA
from .models import (
    AppelIA,
    DemandeBloquee,
    EnigmeStockee,
    JournalAdmin,
    Partie,
    Theme,
)
from .securite import DemandeRefusee, motif_suspect, revele, secrets_de
from .themes import obtenir_ou_generer

LECTURE = "lecture"
ECRITURE = "ecriture"


def trop_de_requetes(cle):
    compteur = f"admin-api:{cle}:{timezone.now():%Y%m%d%H%M}"
    cache.add(compteur, 0, 120)
    return cache.incr(compteur) > settings.ADMIN_REQUETES_MINUTE


class Jeton(HttpBearer):
    def __init__(self, niveau):
        super().__init__()
        self.niveau = niveau

    def authenticate(self, request, token):
        jetons = {ECRITURE: settings.ADMIN_JETON_ECRITURE}
        if self.niveau == LECTURE:
            jetons[LECTURE] = settings.ADMIN_JETON_LECTURE
        for nom, attendu in jetons.items():
            if attendu and len(attendu) >= 32 and hmac.compare_digest(token, attendu):
                if trop_de_requetes(nom):
                    return None
                return nom
        return None


lecture = Jeton(LECTURE)
ecriture = Jeton(ECRITURE)

router_admin = Router(tags=["admin"], auth=lecture)

STATUTS_IA = {"delai": 504, "panne": 503, "credit": 402, "inexploitable": 422}


class ErreurSchema(Schema):
    detail: str


ERREURS = {frozenset({400, 404, 402, 422, 503, 504}): ErreurSchema}


def tracer(action, cible, **details):
    JournalAdmin.objects.create(action=action, cible=str(cible)[:120], details=details)


def erreur_ia(erreur):
    return Status(STATUTS_IA[erreur.categorie], {"detail": str(erreur)})


def confirmer(attendu, recu):
    if str(attendu) != str(recu):
        return Status(
            400,
            {"detail": f"Confirmation refusée : renvoie exactement « {attendu} »."},
        )
    return None


def limite_de(valeur, plafond=50):
    return max(1, min(valeur, plafond))


def theme_court(theme):
    return {
        "id": theme.id,
        "nom": theme.nom,
        "idee": theme.idee,
        "accroche": theme.accroche,
        "antagoniste": theme.antagoniste,
        "effet": theme.effet,
        "masque": theme.masque,
        "enigmes": getattr(theme, "nb_enigmes", None),
        "cree_le": theme.cree_le.isoformat(),
    }


def enigme_courte(enigme):
    return {
        "id": enigme.id,
        "theme_id": enigme.theme_id,
        "type": enigme.type,
        "niveau": enigme.niveau,
        "titre": enigme.titre,
        "mise_en_scene": enigme.mise_en_scene,
        "noms": enigme.noms,
        "indices": enigme.indices,
        "texte_succes": enigme.texte_succes,
        "retiree": enigme.retiree,
        "modele": enigme.modele,
        "cree_le": enigme.cree_le.isoformat(),
    }


@router_admin.get("/stats")
def stats(request):
    maintenant = timezone.now()
    jour = maintenant - timedelta(days=1)
    semaine = maintenant - timedelta(days=7)
    appels_jour = AppelIA.objects.filter(cree_le__gte=jour)

    def cout(qs):
        total = qs.aggregate(total=Sum("cout"))["total"] or Decimal(0)
        return str(total.quantize(Decimal("0.000001")))

    return {
        "themes": Theme.objects.filter(masque=False).count(),
        "themes_masques": Theme.objects.filter(masque=True).count(),
        "enigmes_en_stock": EnigmeStockee.objects.filter(retiree=False).count(),
        "enigmes_retirees": EnigmeStockee.objects.filter(retiree=True).count(),
        "parties_en_cours": Partie.objects.filter(statut=Partie.EN_COURS).count(),
        "joueurs": User.objects.count(),
        "joueurs_bloques": User.objects.filter(is_active=False).count(),
        "appels_ia_24h": appels_jour.count(),
        "erreurs_ia_24h": appels_jour.filter(succes=False).count(),
        "cout_ia_24h": cout(appels_jour),
        "cout_ia_7j": cout(AppelIA.objects.filter(cree_le__gte=semaine)),
        "demandes_bloquees_24h": DemandeBloquee.objects.filter(
            cree_le__gte=jour
        ).count(),
    }


@router_admin.get("/themes")
def themes(request, masques: bool = False, limite: int = 30):
    qs = Theme.objects.annotate(nb_enigmes=Count("enigmes")).filter(masque=masques)
    return [theme_court(t) for t in qs[: limite_de(limite)]]


@router_admin.get("/themes/{theme_id}", response={200: dict, **ERREURS})
def theme(request, theme_id: int):
    trouve = get_object_or_404(Theme, id=theme_id)
    stock = (
        trouve.enigmes.filter(retiree=False)
        .values("niveau", "type")
        .annotate(nombre=Count("id"))
        .order_by("niveau", "type")
    )
    return {
        **theme_court(trouve),
        "description": trouve.description,
        "ambiance": trouve.ambiance,
        "lieux": trouve.lieux,
        "palette": trouve.palette,
        "stock": list(stock),
    }


@router_admin.get("/enigmes")
def enigmes(
    request,
    theme_id: int | None = None,
    type: str | None = None,
    niveau: int | None = None,
    retirees: bool = False,
    limite: int = 20,
):
    qs = EnigmeStockee.objects.filter(retiree=retirees)
    if theme_id:
        qs = qs.filter(theme_id=theme_id)
    if type:
        qs = qs.filter(type=type)
    if niveau:
        qs = qs.filter(niveau=niveau)
    return [enigme_courte(e) for e in qs[: limite_de(limite)]]


@router_admin.get("/parties")
def parties(request, en_cours: bool = True, limite: int = 20):
    qs = Partie.objects.select_related("theme", "joueur")
    if en_cours:
        qs = qs.filter(statut=Partie.EN_COURS)
    return [
        {
            "id": p.id,
            "joueur": p.joueur.pseudo,
            "joueur_id": p.joueur_id,
            "theme": p.theme.nom,
            "niveau": p.niveau,
            "reussies_niveau": p.reussies_niveau,
            "points": p.points,
            "erreurs": p.erreurs,
            "statut": p.statut,
            "maj_le": p.maj_le.isoformat(),
        }
        for p in qs[: limite_de(limite)]
    ]


@router_admin.get("/appels-ia")
def appels_ia(request, erreurs_seulement: bool = False, limite: int = 30):
    qs = AppelIA.objects.all()
    if erreurs_seulement:
        qs = qs.filter(succes=False)
    return [
        {
            "id": a.id,
            "usage": a.usage,
            "modele": a.modele,
            "succes": a.succes,
            "erreur": a.erreur,
            "jetons": a.jetons_entree + a.jetons_sortie,
            "cout": str(a.cout),
            "duree_ms": a.duree_ms,
            "cree_le": a.cree_le.isoformat(),
        }
        for a in qs[: limite_de(limite, 100)]
    ]


@router_admin.get("/demandes-bloquees")
def demandes_bloquees(request, limite: int = 30):
    return [
        {
            "id": d.id,
            "joueur_id": d.utilisateur_id,
            "source": d.source,
            "raison": d.raison,
            "texte": d.texte,
            "cree_le": d.cree_le.isoformat(),
        }
        for d in DemandeBloquee.objects.all()[: limite_de(limite, 100)]
    ]


@router_admin.get("/joueurs")
def joueurs(request, recherche: str = "", limite: int = 20):
    qs = User.objects.annotate(
        nb_parties=Count("parties", distinct=True),
        nb_bloquees=Count("demandes_bloquees", distinct=True),
    ).order_by("-id")
    if recherche:
        qs = qs.filter(pseudo__icontains=recherche[:30])
    return [
        {
            "id": u.id,
            "pseudo": u.pseudo,
            "actif": u.is_active,
            "admin": u.is_staff or u.is_superuser,
            "parties": u.nb_parties,
            "demandes_bloquees": u.nb_bloquees,
        }
        for u in qs[: limite_de(limite)]
    ]


@router_admin.get("/journal")
def journal(request, limite: int = 30):
    return [
        {
            "action": j.action,
            "cible": j.cible,
            "details": j.details,
            "cree_le": j.cree_le.isoformat(),
        }
        for j in JournalAdmin.objects.all()[: limite_de(limite, 100)]
    ]


class IdeeSchema(Schema):
    idee: str = Field(default="", max_length=120)


@router_admin.post("/themes", auth=ecriture, response={200: dict, **ERREURS})
def creer_theme(request, donnees: IdeeSchema):
    try:
        trouve, nouveau = obtenir_ou_generer(None, donnees.idee, quota=False)
    except DemandeRefusee as refus:
        return Status(400, {"detail": str(refus)})
    except ErreurIA as erreur:
        return erreur_ia(erreur)
    tracer("creer_theme", trouve.id, idee=donnees.idee, nouveau=nouveau)
    return {"theme": theme_court(trouve), "nouveau": nouveau}


class MasquerSchema(Schema):
    masque: bool
    confirmation: str


@router_admin.post(
    "/themes/{theme_id}/masquer", auth=ecriture, response={200: dict, **ERREURS}
)
def masquer_theme(request, theme_id: int, donnees: MasquerSchema):
    trouve = get_object_or_404(Theme, id=theme_id)
    refus = confirmer(trouve.nom, donnees.confirmation)
    if refus:
        return refus
    trouve.masque = donnees.masque
    trouve.save(update_fields=["masque"])
    tracer("masquer_theme" if donnees.masque else "afficher_theme", trouve.id)
    return theme_court(trouve)


class PrechargerSchema(Schema):
    types: list[str] = Field(default_factory=lambda: list(TYPES_CONNUS), min_length=1)
    niveaux: int = Field(default=1, ge=1, le=3)
    par_type: int = Field(default=1, ge=1, le=3)


@router_admin.post(
    "/themes/{theme_id}/precharger", auth=ecriture, response={200: dict, **ERREURS}
)
def precharger_theme(request, theme_id: int, donnees: PrechargerSchema):
    trouve = get_object_or_404(Theme, id=theme_id, masque=False)
    if any(t not in TYPES_CONNUS for t in donnees.types):
        return Status(400, {"detail": "Type d'énigme inconnu."})
    try:
        faites = precharger(
            trouve, donnees.types, range(1, donnees.niveaux + 1), donnees.par_type
        )
    except ErreurIA as erreur:
        return erreur_ia(erreur)
    tracer("precharger", trouve.id, faites=faites, **donnees.dict())
    return {"theme_id": trouve.id, "enigmes_ajoutees": faites}


class ConfirmationSchema(Schema):
    confirmation: str


@router_admin.post(
    "/enigmes/{enigme_id}/retirer", auth=ecriture, response={200: dict, **ERREURS}
)
def retirer_enigme(request, enigme_id: int, donnees: ConfirmationSchema):
    enigme = get_object_or_404(EnigmeStockee, id=enigme_id)
    refus = confirmer(enigme.id, donnees.confirmation)
    if refus:
        return refus
    enigme.retiree = True
    enigme.save(update_fields=["retiree"])
    tracer("retirer_enigme", enigme.id)
    return enigme_courte(enigme)


@router_admin.post(
    "/enigmes/{enigme_id}/regenerer", auth=ecriture, response={200: dict, **ERREURS}
)
def regenerer_enigme(request, enigme_id: int, donnees: ConfirmationSchema):
    ancienne = get_object_or_404(EnigmeStockee, id=enigme_id, retiree=False)
    refus = confirmer(ancienne.id, donnees.confirmation)
    if refus:
        return refus
    try:
        nouvelle = fabriquer(ancienne.theme, ancienne.type, ancienne.niveau)
    except ErreurIA as erreur:
        return erreur_ia(erreur)
    ancienne.retiree = True
    ancienne.save(update_fields=["retiree"])
    tracer("regenerer_enigme", ancienne.id, remplacee_par=nouvelle.id)
    return {"retiree": ancienne.id, "nouvelle": enigme_courte(nouvelle)}


class TextesSchema(Schema):
    titre: str | None = Field(default=None, min_length=1, max_length=60)
    mise_en_scene: str | None = Field(default=None, min_length=1, max_length=400)
    indices: list[str] | None = Field(default=None, min_length=3, max_length=3)
    texte_succes: str | None = Field(default=None, min_length=1, max_length=240)


@router_admin.post(
    "/enigmes/{enigme_id}/textes", auth=ecriture, response={200: dict, **ERREURS}
)
def corriger_textes(request, enigme_id: int, donnees: TextesSchema):
    enigme = get_object_or_404(EnigmeStockee, id=enigme_id)
    changements = donnees.dict(exclude_none=True)
    if not changements:
        return Status(400, {"detail": "Aucun texte à corriger."})
    if any(len(i) > 200 or not i.strip() for i in changements.get("indices", [])):
        return Status(400, {"detail": "Chaque indice fait entre 1 et 200 caractères."})
    texte = " ".join(
        [
            *(v for k, v in changements.items() if k != "indices"),
            *changements.get("indices", []),
        ]
    )
    if motif_suspect(texte):
        return Status(400, {"detail": "Le texte contient une instruction suspecte."})
    if revele(texte, secrets_de(enigme.solution)):
        return Status(400, {"detail": "Le texte révèle la solution."})
    for champ, valeur in changements.items():
        setattr(enigme, champ, valeur)
    enigme.save(update_fields=list(changements))
    tracer("corriger_textes", enigme.id, champs=list(changements))
    return enigme_courte(enigme)


class BloquerSchema(Schema):
    bloque: bool
    confirmation: str


@router_admin.post(
    "/joueurs/{joueur_id}/bloquer", auth=ecriture, response={200: dict, **ERREURS}
)
def bloquer_joueur(request, joueur_id: int, donnees: BloquerSchema):
    joueur = get_object_or_404(User, id=joueur_id)
    if joueur.is_staff or joueur.is_superuser:
        return Status(400, {"detail": "Un compte administrateur ne se bloque pas ici."})
    refus = confirmer(joueur.pseudo, donnees.confirmation)
    if refus:
        return refus
    joueur.is_active = not donnees.bloque
    joueur.save(update_fields=["is_active"])
    if donnees.bloque:
        Partie.objects.filter(joueur=joueur, statut=Partie.EN_COURS).update(
            statut=Partie.TERMINEE
        )
    tracer("bloquer_joueur" if donnees.bloque else "debloquer_joueur", joueur.id)
    return {"id": joueur.id, "pseudo": joueur.pseudo, "actif": joueur.is_active}
