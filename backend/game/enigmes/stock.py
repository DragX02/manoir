import hashlib
import json
import logging
import random
import threading
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import timedelta

from django.conf import settings
from django.db import connection, transaction
from django.utils import timezone

from game.ia import OLLAMA, ErreurIA, quota_atteint
from game.models import EnigmeStockee, Partie, Resolution
from game.palette import PALETTE_DEFAUT, palette_valide

from . import habillage
from .catalogue import NOMS, nettoyer_types
from .mecaniques import MECANIQUES, Enigme, generer, points, verifier

NIVEAU_MAX = 10
ESSAIS_UNICITE = 30
ESSAIS_PRECHARGEMENT = 3
PAUSE_ESSAI = 2
PARALLELES_MAX = 16

journal = logging.getLogger("game.enigmes")

_file = ThreadPoolExecutor(max_workers=1, thread_name_prefix="enigmes")
_en_attente = set()
_verrou = threading.Lock()
_verrous_prechargement = {}


def mecanique(enigme_stockee):
    return Enigme(
        type=enigme_stockee.type,
        niveau=enigme_stockee.niveau,
        public=enigme_stockee.donnees,
        solution=enigme_stockee.solution,
    )


def empreinte(type_enigme, donnees):
    brut = json.dumps(
        {"type": type_enigme, "donnees": donnees}, sort_keys=True, ensure_ascii=False
    )
    return hashlib.sha256(brut.encode()).hexdigest()


def empreintes_resolues(joueur):
    return (
        EnigmeStockee.objects.filter(resolutions__partie__joueur=joueur)
        .exclude(empreinte="")
        .values("empreinte")
    )


def empreintes_connues(theme, joueur):
    connues = set(theme.enigmes.values_list("empreinte", flat=True))
    if joueur is not None:
        connues.update(e["empreinte"] for e in empreintes_resolues(joueur))
    return connues


def inedite(theme, type_enigme, niveau, joueur):
    connues = empreintes_connues(theme, joueur)
    for _ in range(ESSAIS_UNICITE):
        enigme = generer(type_enigme, niveau, random.randrange(1 << 30))
        cle = empreinte(type_enigme, enigme.public)
        if cle not in connues:
            return enigme, cle
    return enigme, cle


def modele_pour(utilisateur):
    fournisseur, modele = settings.IA_FOURNISSEUR_ENIGME, settings.IA_MODELE_ENIGME
    if utilisateur is None or fournisseur == OLLAMA or not quota_atteint(utilisateur):
        return fournisseur, modele
    if not settings.IA_MODELE_SECOURS:
        raise ErreurIA("credit")
    return settings.IA_FOURNISSEUR_SECOURS, settings.IA_MODELE_SECOURS


def fabriquer(theme, type_enigme, niveau, utilisateur=None):
    fournisseur, modele = modele_pour(utilisateur)
    enigme, cle = inedite(theme, type_enigme, niveau, utilisateur)
    texte = habillage.habiller(
        enigme,
        theme,
        theme.enigmes.count() + 1,
        utilisateur,
        fournisseur=fournisseur,
        modele=modele,
    )
    return EnigmeStockee.objects.create(
        theme=theme,
        type=type_enigme,
        niveau=niveau,
        donnees=enigme.public,
        solution=enigme.solution,
        empreinte=cle,
        modele=modele,
        **texte,
    )


def disponibles(partie, niveau):
    return (
        EnigmeStockee.objects.filter(
            theme=partie.theme, niveau=niveau, type__in=partie.types, retiree=False
        )
        .exclude(resolutions__partie__joueur=partie.joueur)
        .exclude(empreinte__in=empreintes_resolues(partie.joueur))
        .exclude(id=partie.courante_id)
    )


def tirer(partie):
    dernier = partie.courante.type if partie.courante else ""
    choix = list(disponibles(partie, partie.niveau).order_by("?")[:10])
    choix.sort(key=lambda e: e.type == dernier)
    if choix:
        partie.courante = choix[0]
    else:
        types = [t for t in partie.types if t != dernier] or partie.types
        partie.courante = fabriquer(
            partie.theme, random.choice(types), partie.niveau, partie.joueur
        )
    partie.indices_reveles = 0
    partie.save()
    anticiper(partie)


def vue(partie):
    enigme = partie.courante
    theme = partie.theme
    return {
        "id": partie.id,
        "theme": theme.nom,
        "palette": theme.palette if palette_valide(theme.palette) else PALETTE_DEFAUT,
        "effet": theme.effet,
        "points": partie.points,
        "resolues": partie.resolutions.count(),
        "niveau": partie.niveau,
        "reussies_niveau": partie.reussies_niveau,
        "par_niveau": settings.ENIGMES_PAR_NIVEAU,
        "enigme": {
            "id": str(enigme.id),
            "type": enigme.type,
            "nom_type": NOMS.get(enigme.type, MECANIQUES[enigme.type].nom),
            "famille": MECANIQUES[enigme.type].famille,
            "niveau": enigme.niveau,
            "titre": enigme.titre,
            "mise_en_scene": enigme.mise_en_scene,
            "noms": enigme.noms,
            "donnees": enigme.donnees,
            "indices": enigme.indices[: partie.indices_reveles],
            "indices_restants": len(enigme.indices) - partie.indices_reveles,
            "points_possibles": points(mecanique(enigme), partie.indices_reveles),
        },
    }


def demarrer(joueur, theme, types):
    types = nettoyer_types(types)
    if not types:
        raise ValueError("Choisis au moins un type d'énigme valide.")
    Partie.objects.filter(joueur=joueur, statut=Partie.EN_COURS).update(
        statut=Partie.TERMINEE
    )
    partie = Partie.objects.create(joueur=joueur, theme=theme, types=types)
    try:
        tirer(partie)
    except Exception:
        partie.delete()
        raise
    return partie


def assurer_courante(partie):
    if (
        partie.courante_id is None
        or partie.courante.retiree
        or partie.resolutions.filter(enigme_id=partie.courante_id).exists()
    ):
        tirer(partie)


def indice(partie):
    partie.indices_reveles = min(
        len(partie.courante.indices), partie.indices_reveles + 1
    )
    partie.save(update_fields=["indices_reveles", "maj_le"])


def repondre(partie, reponse):
    assurer_courante(partie)
    enigme = partie.courante
    if not verifier(mecanique(enigme), reponse):
        partie.erreurs += 1
        partie.save(update_fields=["erreurs", "maj_le"])
        return {
            "correct": False,
            "message": "Rien ne se passe. Ce n'est pas la solution.",
            **vue(partie),
        }
    gagnes = points(mecanique(enigme), partie.indices_reveles)
    with transaction.atomic():
        Resolution.objects.create(
            partie=partie,
            enigme=enigme,
            niveau=partie.niveau,
            points=gagnes,
            indices=partie.indices_reveles,
        )
        partie.points += gagnes
        partie.reussies_niveau += 1
        monte = (
            partie.reussies_niveau >= settings.ENIGMES_PAR_NIVEAU
            and partie.niveau < NIVEAU_MAX
        )
        if monte:
            partie.niveau += 1
            partie.reussies_niveau = 0
        partie.save()
    tirer(partie)
    return {
        "correct": True,
        "message": enigme.texte_succes,
        "points_gagnes": gagnes,
        "niveau_monte": monte,
        **vue(partie),
    }


def besoins_de(partie):
    cibles = (
        (partie.niveau, settings.ENIGMES_AVANCE),
        (partie.niveau + 1, settings.ENIGMES_AVANCE_SUIVANT),
    )
    for niveau, cible in cibles:
        if niveau > NIVEAU_MAX:
            continue
        restantes = {
            t: disponibles(partie, niveau).filter(type=t).count() for t in partie.types
        }
        if sum(restantes.values()) < cible:
            type_enigme = min(restantes, key=lambda t: (restantes[t], random.random()))
            yield type_enigme, niveau


def besoins():
    actives = Partie.objects.filter(
        statut=Partie.EN_COURS, maj_le__gte=timezone.now() - timedelta(hours=2)
    ).select_related("theme", "joueur")
    for partie in actives:
        for type_enigme, niveau in besoins_de(partie):
            yield partie, type_enigme, niveau


def preparer(partie_id):
    limite = settings.ENIGMES_AVANCE + settings.ENIGMES_AVANCE_SUIVANT + 2
    faites = 0
    for _ in range(limite):
        partie = (
            Partie.objects.select_related("theme", "joueur")
            .filter(id=partie_id, statut=Partie.EN_COURS)
            .first()
        )
        if partie is None:
            break
        besoin = next(besoins_de(partie), None)
        if besoin is None:
            break
        fabriquer(partie.theme, *besoin, partie.joueur)
        faites += 1
    return faites


def _en_fond(partie_id):
    try:
        faites = preparer(partie_id)
        if faites:
            journal.info(
                "%s énigme(s) préparée(s) pour la partie %s", faites, partie_id
            )
    except ErreurIA as erreur:
        journal.warning(
            "Préparation interrompue (partie %s) : %s", partie_id, erreur.categorie
        )
    except Exception:
        journal.exception("Préparation des énigmes en échec (partie %s)", partie_id)
        raise
    finally:
        with _verrou:
            _en_attente.discard(partie_id)
        connection.close()


def _lancer(partie_id):
    with _verrou:
        if partie_id in _en_attente:
            return
        _en_attente.add(partie_id)
    _file.submit(_en_fond, partie_id)


def anticiper(partie):
    if not settings.ENIGMES_GENERATION_FOND:
        return
    partie_id = partie.id
    transaction.on_commit(lambda: _lancer(partie_id))


def remplir_un():
    for partie, type_enigme, niveau in besoins():
        try:
            return fabriquer(partie.theme, type_enigme, niveau, partie.joueur)
        except ErreurIA as erreur:
            if erreur.categorie == "credit":
                continue
            raise
    return None


def precharger(theme, types, niveaux, par_type):
    faites = 0
    for niveau in niveaux:
        for type_enigme in nettoyer_types(types):
            deja = theme.enigmes.filter(
                niveau=niveau, type=type_enigme, retiree=False
            ).count()
            for _ in range(max(0, par_type - deja)):
                fabriquer(theme, type_enigme, niveau)
                faites += 1
    return faites


def manquantes(themes, types, niveaux, par_type):
    themes = list(themes)
    types = nettoyer_types(types)
    niveaux = list(niveaux)
    existantes = Counter(
        EnigmeStockee.objects.filter(
            theme__in=themes, type__in=types, niveau__in=niveaux, retiree=False
        ).values_list("theme_id", "type", "niveau")
    )
    taches = [
        (theme, type_enigme, niveau)
        for theme in themes
        for niveau in niveaux
        for type_enigme in types
        for _ in range(max(0, par_type - existantes[theme.id, type_enigme, niveau]))
    ]
    return sorted(taches, key=lambda t: (t[2], t[0].nom, types.index(t[1])))


def verrou_prechargement(theme, type_enigme):
    with _verrou:
        return _verrous_prechargement.setdefault(
            (theme.id, type_enigme), threading.Lock()
        )


def fabriquer_avec_essais(theme, type_enigme, niveau, arret):
    try:
        for essai in range(1, ESSAIS_PRECHARGEMENT + 1):
            if arret.is_set():
                return None
            try:
                with verrou_prechargement(theme, type_enigme):
                    return fabriquer(theme, type_enigme, niveau)
            except ErreurIA as erreur:
                if erreur.categorie == "credit":
                    arret.set()
                    raise
                if essai == ESSAIS_PRECHARGEMENT:
                    raise
                time.sleep(PAUSE_ESSAI)
        return None
    finally:
        connection.close()


def precharger_parallele(taches, paralleles, afficher):
    arret = threading.Event()
    bilan = {"ajoutees": 0, "echecs": 0, "credit": False}
    total = len(taches)
    with ThreadPoolExecutor(max_workers=paralleles) as pool:
        futurs = {
            pool.submit(fabriquer_avec_essais, *tache, arret): tache for tache in taches
        }
        for rang, futur in enumerate(as_completed(futurs), start=1):
            theme, type_enigme, niveau = futurs[futur]
            nom = f"niveau {niveau} · {theme.nom} · {type_enigme}"
            try:
                enigme = futur.result()
            except ErreurIA as erreur:
                bilan["echecs"] += 1
                bilan["credit"] = bilan["credit"] or erreur.categorie == "credit"
                afficher(f"! échec {nom} : {erreur.categorie} ({rang}/{total})")
                continue
            except Exception:
                arret.set()
                raise
            if enigme is not None:
                bilan["ajoutees"] += 1
                afficher(f"+ {nom} ({rang}/{total})")
    return bilan
