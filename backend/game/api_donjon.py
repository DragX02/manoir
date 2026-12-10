import logging
import re
import uuid
from datetime import timedelta
from typing import Literal

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from .agents import (
    AgentsIndisponibles,
    RefusAgents,
    appeler_agent,
    enregistrer_appels,
)
from .apparence import (
    CHOIX,
    CURSEURS,
    ApparenceInvalide,
    couleurs_pour,
    valider_apparence,
)
from .donjon import (
    ASSETS_PAR_PARTIE,
    CHAPITRES_CAMPAGNE,
    CLASSES,
    FORMULES,
    FOUILLES_PAR_PARTIE,
    NIVEAU_MAX,
    SOURCES_BUTIN,
    TAILLE_SAC,
    niveau_pour,
    problemes_profil,
    progression,
)
from .ia import MESSAGES as MESSAGES_IA
from .ia import panne_simulee, quota_atteint
from .models import AppelIA, PartieDonjon, ProfilDonjon
from .securite import DemandeRefusee, controler_entree

router_donjon = Router(tags=["donjon"], auth=django_auth)

ERREURS = frozenset({400, 402, 404, 409, 422, 429, 503, 504})
SESSION_PERSONNAGE = "personnage_donjon"
PSEUDO = re.compile(r"^[\w-]{3,20}$")


class ErreurDonjonSchema(Schema):
    detail: str
    categorie: str


class ProfilSchema(Schema):
    id: int
    pseudo: str
    intro_vue: bool
    classe: str
    niveau: int
    experience: int
    dans_niveau: int
    pour_niveau: int
    stats: dict[str, int]
    competences: dict[str, int]
    equipement: dict[str, str]
    potions_auto: dict[str, dict]
    apparence: dict
    origine: str


class ProfilEntreeSchema(Schema):
    classe: str = Field(max_length=20)
    experience: int = Field(ge=0, le=10_000_000)
    stats: dict[str, int] = Field(default_factory=dict)
    competences: dict[str, int] = Field(default_factory=dict)
    equipement: dict[str, str] = Field(default_factory=dict)
    potions_auto: dict[str, dict] = Field(default_factory=dict)


class PersonnageSchema(Schema):
    id: int
    pseudo: str
    classe: str
    niveau: int
    intro_vue: bool
    apparence: dict
    origine: str


class PersonnagesSchema(Schema):
    personnages: list[PersonnageSchema]
    max: int
    actif: int | None
    plafond: int
    etages_reussis: int
    etages_par_place: int


class NouveauPersonnageSchema(Schema):
    pseudo: str = Field(min_length=3, max_length=20)
    classe: str = Field(max_length=20)
    apparence: dict | None = None
    origine: Literal["heritier", "chasseur", "erudit", "egare"] = "egare"


class ApparenceSchema(Schema):
    apparence: dict


EMPLACEMENTS = ("arme", "tete", "torse", "mains", "jambes", "pieds")


class NouvellePartieSchema(Schema):
    theme: str = Field(min_length=2, max_length=80)
    suite_de: str | None = Field(default=None, max_length=32)


class MonstreSchema(Schema):
    nom: str = Field(min_length=2, max_length=60)
    taille: float = Field(default=1.8, ge=0.5, le=4)


class IndiceSchema(Schema):
    salle_id: str = Field(max_length=20)


class ChoixSchema(IndiceSchema):
    option: Literal["a", "b"]


class ButinSchema(Schema):
    source: str = Field(max_length=12)
    niveau: int = Field(ge=1, le=NIVEAU_MAX)


class FouilleSchema(Schema):
    x: int = Field(ge=0, le=40)
    y: int = Field(ge=0, le=40)


class SortieSchema(Schema):
    reponse: str = Field(default="", max_length=60)
    items: list[str] = Field(default_factory=list, max_length=10)


class ObjetSchema(Schema):
    objet_id: str = Field(max_length=40)


class CleSchema(Schema):
    cle: str = Field(min_length=1, max_length=60)


class DeplacementSchema(CleSchema):
    case: int = Field(ge=0, lt=TAILLE_SAC)


class FormuleSchema(Schema):
    formule: str = Field(max_length=30)


def erreur(code, detail, categorie):
    return Status(code, {"detail": detail, "categorie": categorie})


journal_agents = logging.getLogger("game.agents")


def oublier_personnages(cles):
    for cle in cles:
        try:
            appeler_agent("oublier_joueur", joueur_id=cle)
        except (AgentsIndisponibles, RefusAgents) as probleme:
            journal_agents.warning(
                "Personnage %s non effacé chez les agents : %s", cle, probleme
            )


OUTILS_IA = frozenset({"nouvelle_partie", "asset_monstre", "butin"})
STATUTS_IA = {"delai": 504, "panne": 503, "credit": 402, "inexploitable": 422}


def erreur_ia(categorie):
    if categorie == "panne":
        return erreur(
            503,
            "Les agents du donjon sont indisponibles. Réessaie dans un instant.",
            "panne",
        )
    return erreur(STATUTS_IA[categorie], MESSAGES_IA[categorie], categorie)


def debut_de_campagne(etage):
    return (etage - 1) % CHAPITRES_CAMPAGNE == 0


def blocage_ia(outil, joueur, etage):
    categorie = panne_simulee()
    if categorie:
        AppelIA.objects.create(
            utilisateur=joueur,
            usage=f"donjon_{outil}"[:30],
            modele="simulation",
            erreur=categorie,
        )
        return erreur_ia(categorie)
    if (
        outil == "nouvelle_partie"
        and debut_de_campagne(etage)
        and quota_atteint(joueur)
    ):
        return erreur(429, MESSAGES_IA["credit"], "credit")
    return None


def agent(outil, joueur=None, **arguments):
    if outil in OUTILS_IA and joueur is not None:
        bloque = blocage_ia(outil, joueur, arguments.get("etage", 1))
        if bloque:
            return bloque
    try:
        resultat = appeler_agent(outil, **arguments)
    except AgentsIndisponibles as panne:
        enregistrer_appels(joueur, panne.appels)
        return erreur_ia(panne.categorie)
    except RefusAgents as refus:
        enregistrer_appels(joueur, refus.appels)
        return erreur(400, str(refus), "refus")
    if isinstance(resultat, dict) and "appels_ia" in resultat:
        enregistrer_appels(joueur, resultat.pop("appels_ia"))
    return resultat


def probleme_equipement(equipement, objets):
    par_id = {o.get("id"): o for o in objets}
    for emplacement, objet_id in equipement.items():
        objet = par_id.get(objet_id)
        if objet is None:
            return "Cet objet n’est pas dans ton sac."
        if objet.get("identifie") is False:
            return "Identifie cet objet avant de l’équiper."
        if emplacement == "arme":
            if objet.get("type") != "arme":
                return "Seule une arme va dans la main."
        elif (
            objet.get("type") != "armure"
            or objet.get("emplacement", "torse") != emplacement
        ):
            return "Cet objet ne se porte pas à cet emplacement."
    return None


def refus_de(refus):
    return erreur(429 if refus.raison == "rafale" else 400, str(refus), refus.raison)


def personnage_actif(request):
    personnage_id = request.session.get(SESSION_PERSONNAGE)
    if personnage_id is None:
        return None, erreur(409, "Choisis d'abord un personnage.", "personnage")
    personnage = ProfilDonjon.objects.filter(
        id=personnage_id, joueur=request.user
    ).first()
    if personnage is None:
        request.session.pop(SESSION_PERSONNAGE, None)
        return None, erreur(409, "Choisis d'abord un personnage.", "personnage")
    return personnage, None


def places_du_joueur(utilisateur):
    reussis = PartieDonjon.objects.filter(
        joueur=utilisateur, statut=PartieDonjon.GAGNEE
    ).count()
    pas = max(1, settings.DONJON_ETAGES_PAR_PLACE)
    places = min(
        settings.DONJON_PERSONNAGES_PLAFOND,
        settings.DONJON_PERSONNAGES_MAX + reussis // pas,
    )
    return places, reussis


def personnage_du_joueur(request, personnage_id):
    return get_object_or_404(ProfilDonjon, id=personnage_id, joueur=request.user)


def resume_personnage(personnage):
    return {
        "id": personnage.id,
        "pseudo": personnage.pseudo,
        "classe": personnage.classe,
        "niveau": niveau_pour(personnage.experience),
        "intro_vue": personnage.intro_vue,
        "apparence": personnage.apparence,
        "origine": personnage.origine,
    }


def donner_depart(personnage):
    resultat = agent(
        "donner_depart", joueur_id=personnage.cle_agents, classe=personnage.classe
    )
    if not isinstance(resultat, dict):
        return
    equipement = dict(personnage.equipement)
    for objet in resultat.get("objets", []):
        emplacement = objet.get("emplacement") or "arme"
        if emplacement in EMPLACEMENTS and emplacement not in equipement:
            equipement[emplacement] = objet["id"]
    if equipement != personnage.equipement:
        personnage.equipement = equipement
        personnage.save(update_fields=["equipement", "maj_le"])


def schema_profil(profil):
    return {
        **progression(profil.experience),
        "id": profil.id,
        "pseudo": profil.pseudo,
        "intro_vue": profil.intro_vue,
        "classe": profil.classe,
        "stats": profil.stats,
        "competences": profil.competences,
        "equipement": profil.equipement,
        "potions_auto": profil.potions_auto,
        "apparence": profil.apparence,
        "origine": profil.origine,
    }


def partie_en_cours(request, partie_id):
    partie = get_object_or_404(PartieDonjon, id=partie_id, joueur=request.user)
    if partie.statut != PartieDonjon.EN_COURS:
        return None, erreur(409, "Cette partie est terminée.", "terminee")
    return partie, None


@router_donjon.get("/personnages", response=PersonnagesSchema)
def lister_personnages(request):
    personnages = ProfilDonjon.objects.filter(joueur=request.user)
    actif = request.session.get(SESSION_PERSONNAGE)
    places, reussis = places_du_joueur(request.user)
    return {
        "personnages": [resume_personnage(p) for p in personnages],
        "max": places,
        "actif": actif if any(p.id == actif for p in personnages) else None,
        "plafond": settings.DONJON_PERSONNAGES_PLAFOND,
        "etages_reussis": reussis,
        "etages_par_place": settings.DONJON_ETAGES_PAR_PLACE,
    }


@router_donjon.post(
    "/personnages", response={200: PersonnageSchema, ERREURS: ErreurDonjonSchema}
)
def creer_personnage(request, donnees: NouveauPersonnageSchema):
    places, _ = places_du_joueur(request.user)
    if ProfilDonjon.objects.filter(joueur=request.user).count() >= places:
        return erreur(
            409,
            f"Tu as déjà {places} personnages. Réussis des étages pour en débloquer.",
            "limite",
        )
    if donnees.classe not in CLASSES:
        return erreur(400, "Classe inconnue.", "personnage")
    try:
        pseudo = controler_entree(request.user, "donjon_pseudo", donnees.pseudo, 20)
    except DemandeRefusee as refus:
        return refus_de(refus)
    if not PSEUDO.match(pseudo):
        return erreur(
            400,
            "Le pseudo fait 3 à 20 caractères : lettres, chiffres, - ou _.",
            "personnage",
        )
    if ProfilDonjon.objects.filter(pseudo__iexact=pseudo).exists():
        return erreur(409, "Ce pseudo est déjà pris.", "pseudo")
    apparence = {}
    if donnees.apparence is not None:
        try:
            apparence = valider_apparence(donnees.classe, donnees.apparence)
        except ApparenceInvalide as probleme:
            return erreur(400, str(probleme), "apparence")
    personnage = ProfilDonjon.objects.create(
        joueur=request.user,
        pseudo=pseudo,
        classe=donnees.classe,
        apparence=apparence,
        origine=donnees.origine,
        cle_agents=f"perso-{uuid.uuid4().hex[:16]}",
    )
    donner_depart(personnage)
    request.session[SESSION_PERSONNAGE] = personnage.id
    return resume_personnage(personnage)


@router_donjon.get("/apparence/options", response=dict)
def options_apparence(request, classe: str = "guerrier"):
    if classe not in CLASSES:
        classe = "guerrier"
    return {
        "curseurs": {k: list(v) for k, v in CURSEURS.items()},
        "choix": CHOIX,
        "couleurs": couleurs_pour(classe),
    }


@router_donjon.put(
    "/personnages/{personnage_id}/apparence",
    response={200: PersonnageSchema, ERREURS: ErreurDonjonSchema},
)
def changer_apparence(request, personnage_id: int, donnees: ApparenceSchema):
    personnage = personnage_du_joueur(request, personnage_id)
    try:
        personnage.apparence = valider_apparence(personnage.classe, donnees.apparence)
    except ApparenceInvalide as probleme:
        return erreur(400, str(probleme), "apparence")
    personnage.save(update_fields=["apparence", "maj_le"])
    return resume_personnage(personnage)


@router_donjon.post("/personnages/{personnage_id}/choisir", response=ProfilSchema)
def choisir_personnage(request, personnage_id: int):
    personnage = personnage_du_joueur(request, personnage_id)
    request.session[SESSION_PERSONNAGE] = personnage.id
    donner_depart(personnage)
    return schema_profil(personnage)


@router_donjon.post("/personnages/{personnage_id}/intro", response=PersonnageSchema)
def intro_vue(request, personnage_id: int):
    personnage = personnage_du_joueur(request, personnage_id)
    if not personnage.intro_vue:
        personnage.intro_vue = True
        personnage.save(update_fields=["intro_vue", "maj_le"])
    return resume_personnage(personnage)


@router_donjon.delete("/personnages/{personnage_id}", response=dict)
def supprimer_personnage(request, personnage_id: int):
    personnage = personnage_du_joueur(request, personnage_id)
    if request.session.get(SESSION_PERSONNAGE) == personnage.id:
        request.session.pop(SESSION_PERSONNAGE, None)
    oublier_personnages([personnage.cle_agents])
    personnage.delete()
    return {"supprime": personnage_id}


@router_donjon.get("/profil", response={200: ProfilSchema, ERREURS: ErreurDonjonSchema})
def lire_profil(request):
    profil, refus = personnage_actif(request)
    if refus:
        return refus
    return schema_profil(profil)


@router_donjon.put("/profil", response={200: ProfilSchema, ERREURS: ErreurDonjonSchema})
def ecrire_profil(request, donnees: ProfilEntreeSchema):
    profil, refus = personnage_actif(request)
    if refus:
        return refus
    if donnees.experience < profil.experience:
        return erreur(400, "L'expérience ne peut pas baisser.", "profil")
    niveau = niveau_pour(donnees.experience)
    problemes = problemes_profil(
        donnees.classe, niveau, donnees.stats, donnees.competences
    )
    if problemes:
        return erreur(400, " ; ".join(problemes), "profil")
    equipement = dict(donnees.equipement)
    if "armure" in equipement:
        equipement.setdefault("torse", equipement.pop("armure"))
    equipement = {k: v for k, v in equipement.items() if k in EMPLACEMENTS}
    if equipement != profil.equipement:
        contenu = agent("voir_inventaire", joueur_id=profil.cle_agents)
        if isinstance(contenu, Status):
            return contenu
        probleme = probleme_equipement(equipement, contenu.get("objets", []))
        if probleme:
            return erreur(400, probleme, "equipement")
    profil.classe = donnees.classe
    profil.experience = donnees.experience
    profil.stats = donnees.stats
    profil.competences = donnees.competences
    profil.equipement = equipement
    profil.potions_auto = {
        k: {
            "actif": bool(v.get("actif")),
            "seuil": max(10, min(80, int(v.get("seuil", 35)))),
        }
        for k, v in donnees.potions_auto.items()
        if k in ("vie", "mana") and isinstance(v, dict)
    }
    profil.save()
    return schema_profil(profil)


@router_donjon.get("/inventaire", response={200: dict, ERREURS: ErreurDonjonSchema})
def inventaire(request):
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    return agent("voir_inventaire", joueur_id=personnage.cle_agents)


@router_donjon.post(
    "/inventaire/enchanter", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def enchanter(request, donnees: ObjetSchema):
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    return agent(
        "enchanter", joueur_id=personnage.cle_agents, objet_id=donnees.objet_id
    )


@router_donjon.post(
    "/inventaire/parchemins", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def parchemin(request, donnees: FormuleSchema):
    if donnees.formule not in FORMULES:
        return erreur(400, "Formule inconnue.", "refus")
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    return agent(
        "fabriquer_parchemin", joueur_id=personnage.cle_agents, formule=donnees.formule
    )


@router_donjon.post(
    "/inventaire/potions", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def boire(request, donnees: ObjetSchema):
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    return agent(
        "utiliser_potion", joueur_id=personnage.cle_agents, objet_id=donnees.objet_id
    )


@router_donjon.post(
    "/inventaire/identifier", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def identifier(request, donnees: CleSchema):
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    return agent("identifier", joueur_id=personnage.cle_agents, cle=donnees.cle)


@router_donjon.post(
    "/inventaire/deplacer", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def deplacer(request, donnees: DeplacementSchema):
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    return agent(
        "deplacer",
        joueur_id=personnage.cle_agents,
        cle=donnees.cle,
        case=donnees.case,
    )


@router_donjon.post(
    "/inventaire/jeter", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def jeter(request, donnees: CleSchema):
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    if donnees.cle in personnage.equipement.values():
        return erreur(409, "Retire cet objet avant de le jeter.", "equipement")
    return agent("jeter", joueur_id=personnage.cle_agents, cle=donnees.cle)


@router_donjon.post("/parties", response={200: dict, ERREURS: ErreurDonjonSchema})
def nouvelle_partie(request, donnees: NouvellePartieSchema):
    profil, refus = personnage_actif(request)
    if refus:
        return refus
    precedente = None
    if donnees.suite_de:
        precedente = PartieDonjon.objects.filter(
            id=donnees.suite_de, joueur=request.user, personnage=profil
        ).first()
        if precedente is None or precedente.statut != PartieDonjon.GAGNEE:
            return erreur(409, "L’étage précédent n’est pas réussi.", "etage")
        if PartieDonjon.objects.filter(precedente=precedente).exists():
            return erreur(409, "Cet étage a déjà été franchi.", "etage")
    depuis = timezone.now() - timedelta(days=1)
    if (
        PartieDonjon.objects.filter(joueur=request.user, cree_le__gte=depuis).count()
        >= settings.DONJON_PARTIES_JOUR
    ):
        return erreur(429, "Tu as atteint le nombre de donjons du jour.", "credit")
    if precedente is not None:
        theme = precedente.theme
    else:
        try:
            theme = controler_entree(request.user, "donjon_theme", donnees.theme, 80)
        except DemandeRefusee as refus:
            return refus_de(refus)
        if len(theme) < 2:
            return erreur(400, "Donne un thème au donjon.", "refus")
    etage = precedente.etage + 1 if precedente else 1
    resultat = agent(
        "nouvelle_partie",
        joueur=request.user,
        joueur_id=profil.cle_agents,
        theme=theme,
        classe=profil.classe,
        etage=etage,
        fiche={
            "pseudo": profil.pseudo,
            "origine": profil.origine,
            "niveau": niveau_pour(profil.experience),
        },
    )
    if isinstance(resultat, Status):
        return resultat
    PartieDonjon.objects.create(
        id=resultat["partie_id"],
        joueur=request.user,
        personnage=profil,
        theme=theme,
        classe=profil.classe,
        etage=etage,
        precedente=precedente,
    )
    return {**resultat, "etage": etage, "theme": theme}


@router_donjon.post(
    "/parties/{partie_id}/monstres", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def monstre(request, partie_id: str, donnees: MonstreSchema):
    partie, refus = partie_en_cours(request, partie_id)
    if refus:
        return refus
    if partie.assets >= ASSETS_PAR_PARTIE:
        return erreur(429, "Trop de monstres demandés pour ce donjon.", "credit")
    try:
        nom = controler_entree(request.user, "donjon_monstre", donnees.nom, 60)
    except DemandeRefusee as refus_securite:
        return refus_de(refus_securite)
    resultat = agent(
        "asset_monstre",
        joueur=request.user,
        partie_id=partie.id,
        nom=nom,
        taille=donnees.taille,
    )
    if not isinstance(resultat, Status):
        partie.assets += 1
        partie.save(update_fields=["assets", "maj_le"])
    return resultat


@router_donjon.post(
    "/parties/{partie_id}/indices", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def indice(request, partie_id: str, donnees: IndiceSchema):
    partie, refus = partie_en_cours(request, partie_id)
    if refus:
        return refus
    resultat = agent("indice_sous_boss", partie_id=partie.id, salle_id=donnees.salle_id)
    if not isinstance(resultat, Status):
        noter_indice(partie.id, donnees.salle_id)
    return resultat


def noter_indice(partie_id, salle_id):
    with transaction.atomic():
        partie = PartieDonjon.objects.select_for_update().get(id=partie_id)
        if salle_id not in partie.indices:
            partie.indices = [*partie.indices, salle_id]
            partie.save(update_fields=["indices", "maj_le"])


@router_donjon.post(
    "/parties/{partie_id}/butin", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def butin(request, partie_id: str, donnees: ButinSchema):
    partie, refus = partie_en_cours(request, partie_id)
    if refus:
        return refus
    if donnees.source not in SOURCES_BUTIN:
        return erreur(400, "Source de butin inconnue.", "refus")
    deja = partie.butins.get(donnees.source, 0)
    if deja >= SOURCES_BUTIN[donnees.source]:
        return erreur(429, "Plus de butin de ce type dans ce donjon.", "credit")
    experience = partie.personnage.experience if partie.personnage else 0
    niveau = min(NIVEAU_MAX, niveau_pour(experience) + (partie.etage - 1) * 2)
    resultat = agent(
        "butin",
        joueur=request.user,
        partie_id=partie.id,
        source=donnees.source,
        niveau=niveau,
    )
    if not isinstance(resultat, Status):
        partie.butins = {**partie.butins, donnees.source: deja + 1}
        partie.save(update_fields=["butins", "maj_le"])
    return resultat


@router_donjon.post(
    "/parties/{partie_id}/fouiller", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def fouiller(request, partie_id: str, donnees: FouilleSchema):
    partie, refus = partie_en_cours(request, partie_id)
    if refus:
        return refus
    if partie.fouilles >= FOUILLES_PAR_PARTIE:
        return erreur(429, "Tu as déjà fouillé partout.", "credit")
    partie.fouilles += 1
    partie.save(update_fields=["fouilles", "maj_le"])
    return agent("fouiller", partie_id=partie.id, x=donnees.x, y=donnees.y)


@router_donjon.post(
    "/parties/{partie_id}/sortie", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def sortie(request, partie_id: str, donnees: SortieSchema):
    partie, refus = partie_en_cours(request, partie_id)
    if refus:
        return refus
    if donnees.items:
        resultat = agent("deposer_items", partie_id=partie.id, items_cles=donnees.items)
    else:
        resultat = agent(
            "repondre_enigme", partie_id=partie.id, reponse=donnees.reponse
        )
    if not isinstance(resultat, Status) and resultat.get("sortie"):
        partie.statut = PartieDonjon.GAGNEE
        partie.save(update_fields=["statut", "maj_le"])
        return {**resultat, "etage": partie.etage, "etage_suivant": partie.etage + 1}
    return resultat


@router_donjon.post(
    "/parties/{partie_id}/choix", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def choix(request, partie_id: str, donnees: ChoixSchema):
    partie, refus = partie_en_cours(request, partie_id)
    if refus:
        return refus
    if donnees.salle_id not in partie.indices:
        return erreur(409, "Ce gardien n’est pas encore vaincu.", "choix")
    return agent(
        "choisir",
        partie_id=partie.id,
        salle_id=donnees.salle_id,
        option=donnees.option,
    )


@router_donjon.get("/campagne", response={200: dict, ERREURS: ErreurDonjonSchema})
def campagne(request):
    personnage, refus = personnage_actif(request)
    if refus:
        return refus
    return agent("voir_campagne", joueur_id=personnage.cle_agents)


@router_donjon.post(
    "/parties/{partie_id}/abandon", response={200: dict, ERREURS: ErreurDonjonSchema}
)
def abandon(request, partie_id: str):
    partie, refus = partie_en_cours(request, partie_id)
    if refus:
        return refus
    partie.statut = PartieDonjon.ABANDONNEE
    partie.save(update_fields=["statut", "maj_le"])
    return {"statut": partie.statut}
