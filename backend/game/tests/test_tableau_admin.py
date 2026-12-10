from datetime import datetime, time, timedelta

import pytest
from django.contrib.auth.models import Group
from django.test import Client
from django.utils import timezone

from accounts.models import NOM_GROUPE_ADMIN, User
from game.enigmes.catalogue import TYPES_CONNUS
from game.models import AppelIA, DemandeBloquee, EnigmeStockee, Theme

pytestmark = pytest.mark.django_db

MOT_DE_PASSE = "Un-mot-de-passe-solide-42"

ROUTES = [
    "resume",
    "couts-par-jour",
    "repartition",
    "joueurs",
    "appels",
    "demandes-bloquees",
    "stock",
]


def creer_joueur(pseudo, **champs):
    return User.objects.create_user(
        f"{pseudo.lower()}@example.com", pseudo, MOT_DE_PASSE, **champs
    )


def rendre_admin(utilisateur):
    groupe, _ = Group.objects.get_or_create(name=NOM_GROUPE_ADMIN)
    utilisateur.groups.add(groupe)
    return utilisateur


def connecte(utilisateur):
    client = Client()
    client.force_login(utilisateur)
    return client


@pytest.fixture
def admin():
    return connecte(rendre_admin(creer_joueur("Gardien")))


def lire(client, route, **parametres):
    reponse = client.get(f"/api/tableau-admin/{route}", parametres)
    assert reponse.status_code == 200, reponse.content
    return reponse.json()


def appel_ia(il_y_a=timedelta(hours=1), le=None, **champs):
    valeurs = {"usage": "enigme", "modele": "modele-a", "succes": True, **champs}
    appel = AppelIA.objects.create(**valeurs)
    AppelIA.objects.filter(pk=appel.pk).update(cree_le=le or timezone.now() - il_y_a)
    return appel


def creer_theme(nom, **champs):
    return Theme.objects.create(
        nom=nom,
        accroche="Une accroche assez longue.",
        description="x" * 40,
        ambiance="y" * 20,
        antagoniste="Comtesse Ysolde",
        **champs,
    )


def creer_enigme(theme, type_enigme, **champs):
    return EnigmeStockee.objects.create(
        theme=theme,
        type=type_enigme,
        niveau=1,
        donnees={},
        solution={"code": "SOLUTION-SECRETE"},
        titre="Titre",
        mise_en_scene="Scène",
        texte_succes="Bravo",
        **champs,
    )


@pytest.mark.parametrize("route", ROUTES)
def test_visiteur_refuse(route):
    assert Client().get(f"/api/tableau-admin/{route}").status_code == 401


@pytest.mark.parametrize("route", ROUTES)
def test_joueur_refuse(route):
    client = connecte(creer_joueur("Joueur"))
    assert client.get(f"/api/tableau-admin/{route}").status_code == 403


@pytest.mark.parametrize("route", ROUTES)
def test_admin_accepte(admin, route):
    assert admin.get(f"/api/tableau-admin/{route}").status_code == 200


def test_superutilisateur_hors_du_groupe_refuse():
    client = connecte(creer_joueur("Racine", is_staff=True, is_superuser=True))
    assert client.get("/api/tableau-admin/resume").status_code == 403


@pytest.mark.parametrize("est_admin", [False, True])
def test_compte_bloque_refuse(est_admin):
    utilisateur = creer_joueur("Bloque")
    if est_admin:
        rendre_admin(utilisateur)
    client = connecte(utilisateur)
    utilisateur.is_active = False
    utilisateur.save(update_fields=["is_active"])
    assert client.get("/api/tableau-admin/resume").status_code == 401


def test_role_retire_pendant_la_session():
    utilisateur = rendre_admin(creer_joueur("Ancien"))
    client = connecte(utilisateur)
    assert client.get("/api/tableau-admin/resume").status_code == 200
    utilisateur.groups.clear()
    assert client.get("/api/tableau-admin/resume").status_code == 403


def test_jeton_de_l_api_mcp_refuse(settings):
    settings.ADMIN_JETON_LECTURE = "l" * 40
    reponse = Client().get(
        "/api/tableau-admin/resume", HTTP_AUTHORIZATION=f"Bearer {'l' * 40}"
    )
    assert reponse.status_code == 401


@pytest.mark.parametrize("route", ROUTES)
@pytest.mark.parametrize("methode", ["post", "put", "patch", "delete"])
def test_aucune_ecriture(admin, route, methode):
    reponse = getattr(admin, methode)(f"/api/tableau-admin/{route}")
    assert reponse.status_code == 405


def test_tableau_vide(admin):
    resume = lire(admin, "resume")
    assert resume["total"] == {
        "appels": 0,
        "erreurs": 0,
        "taux_erreur": 0.0,
        "jetons_entree": 0,
        "jetons_sortie": 0,
        "cout": "0.000000",
        "duree_moyenne_ms": 0,
    }
    assert resume["enigme"]["cout_moyen"] is None
    assert lire(admin, "repartition") == {"jours": 30, "usages": [], "modeles": []}
    assert lire(admin, "joueurs")["joueurs"] == []
    assert lire(admin, "appels") == []
    assert lire(admin, "demandes-bloquees") == []


def test_indicateurs_par_periode(admin):
    appel_ia(cout="0.000001", jetons_entree=100, jetons_sortie=10, duree_ms=100)
    appel_ia(cout="0.100002", jetons_entree=200, jetons_sortie=20, duree_ms=200)
    appel_ia(succes=False, erreur="panne", duree_ms=600)
    appel_ia(il_y_a=timedelta(days=3), cout="0.200000", jetons_entree=1000)
    appel_ia(il_y_a=timedelta(days=10), cout="0.300000", jetons_sortie=5000)

    resume = lire(admin, "resume")

    assert resume["jour"] == {
        "appels": 3,
        "erreurs": 1,
        "taux_erreur": 0.3333,
        "jetons_entree": 300,
        "jetons_sortie": 30,
        "cout": "0.100003",
        "duree_moyenne_ms": 300,
    }
    assert resume["semaine"]["appels"] == 4
    assert resume["semaine"]["cout"] == "0.300003"
    assert resume["semaine"]["taux_erreur"] == 0.25
    assert resume["total"]["appels"] == 5
    assert resume["total"]["cout"] == "0.600003"
    assert resume["total"]["jetons_sortie"] == 5030


def test_cout_moyen_compte_les_echecs_et_les_gratuits(admin):
    appel_ia(cout="0.003000")
    appel_ia(cout="0.001000", succes=False, erreur="rejet")
    appel_ia(cout="0")
    appel_ia(usage="theme", cout="0.010000")
    appel_ia(usage="guide", cout="9")

    resume = lire(admin, "resume")

    assert resume["enigme"] == {
        "generations": 2,
        "generations_sans_cout": 1,
        "cout_total": "0.004000",
        "cout_moyen": "0.002000",
    }
    assert resume["theme"]["cout_moyen"] == "0.010000"


def test_erreurs_par_categorie(admin):
    for erreur in ["delai", "panne", "panne", "credit", "rejet", "coupee", "format"]:
        appel_ia(succes=False, erreur=erreur)
    appel_ia(il_y_a=timedelta(days=2), succes=False, erreur="delai")
    appel_ia(il_y_a=timedelta(days=9), succes=False, erreur="delai")
    appel_ia()

    resume = lire(admin, "resume")

    assert resume["erreurs_jour"] == {
        "delai": 1,
        "panne": 2,
        "credit": 1,
        "inexploitable": 2,
        "format": 1,
    }
    assert resume["erreurs_semaine"]["delai"] == 2
    assert sum(resume["erreurs_jour"].values()) == resume["jour"]["erreurs"]


def a_l_heure_locale(jour, heure):
    return timezone.make_aware(datetime.combine(jour, heure))


def test_couts_par_jour_a_l_heure_de_bruxelles(admin):
    aujourdhui = timezone.localdate()
    hier = aujourdhui - timedelta(days=1)
    appel_ia(le=a_l_heure_locale(aujourdhui, time(0, 30)), cout="0.000002")
    appel_ia(le=a_l_heure_locale(hier, time(23, 30)), cout="0.000003")
    appel_ia(le=a_l_heure_locale(hier, time(12)), succes=False, erreur="delai")
    appel_ia(
        le=a_l_heure_locale(aujourdhui - timedelta(days=14), time(23, 59)), cout="5"
    )

    jours = lire(admin, "couts-par-jour")

    assert len(jours) == 14
    assert jours[0]["jour"] == str(aujourdhui - timedelta(days=13))
    assert jours[-1] == {
        "jour": str(aujourdhui),
        "appels": 1,
        "erreurs": 0,
        "cout": "0.000002",
    }
    assert jours[-2] == {
        "jour": str(hier),
        "appels": 2,
        "erreurs": 1,
        "cout": "0.000003",
    }
    assert sum(jour["appels"] for jour in jours) == 3


def test_repartition_par_usage_et_modele(admin):
    appel_ia(cout="0.002", jetons_entree=10, jetons_sortie=1)
    appel_ia(cout="0.001", succes=False, erreur="rejet", modele="modele-b")
    appel_ia(usage="theme", cout="0.010", modele="modele-b")
    appel_ia(il_y_a=timedelta(days=40), usage="guide", cout="1")

    repartition = lire(admin, "repartition")

    assert [groupe["nom"] for groupe in repartition["usages"]] == ["theme", "enigme"]
    assert repartition["usages"][1] == {
        "nom": "enigme",
        "appels": 2,
        "erreurs": 1,
        "taux_erreur": 0.5,
        "jetons_entree": 10,
        "jetons_sortie": 1,
        "cout": "0.003000",
    }
    assert [(g["nom"], g["cout"]) for g in repartition["modeles"]] == [
        ("modele-b", "0.011000"),
        ("modele-a", "0.002000"),
    ]


def test_consommation_et_quota(admin, settings):
    settings.IA_QUOTA_JOUR = 4
    gourmand = creer_joueur("Gourmand")
    sobre = creer_joueur("Sobre")
    for _ in range(5):
        appel_ia(utilisateur=gourmand, cout="0.001")
    appel_ia(utilisateur=sobre, cout="0.5", succes=False, erreur="panne")
    appel_ia(il_y_a=timedelta(hours=25), utilisateur=sobre)
    appel_ia(utilisateur=None)

    settings.IA_QUOTA_AVENTURIER = 10
    settings.IA_QUOTA_LEGENDE = 20
    sobre.palier = "aventurier"
    sobre.save()

    assert lire(admin, "joueurs") == {
        "quota": 4,
        "quotas": {"gratuit": 4, "aventurier": 10, "legende": 20},
        "joueurs": [
            {
                "pseudo": "Gourmand",
                "palier": "gratuit",
                "appels": 5,
                "cout": "0.005000",
                "part_quota": 1.25,
            },
            {
                "pseudo": "Sobre",
                "palier": "aventurier",
                "appels": 1,
                "cout": "0.500000",
                "part_quota": 0.1,
            },
        ],
    }


def test_quota_nul(admin, settings):
    settings.IA_QUOTA_JOUR = 0
    appel_ia(utilisateur=creer_joueur("Joueur"))
    assert lire(admin, "joueurs")["joueurs"][0]["part_quota"] == 1.0


def test_dix_joueurs_au_plus(admin):
    for numero in range(12):
        appel_ia(utilisateur=creer_joueur(f"Joueur{numero}"))
    assert len(lire(admin, "joueurs", limite=500)["joueurs"]) == 10
    assert len(lire(admin, "joueurs", limite=-3)["joueurs"]) == 1


def test_derniers_appels(admin):
    for minute in range(105):
        appel_ia(il_y_a=timedelta(minutes=minute), duree_ms=minute)
    appel_ia(il_y_a=timedelta(days=2), succes=False, erreur="delai")

    assert len(lire(admin, "appels")) == 30
    assert len(lire(admin, "appels", limite=9999)) == 100
    assert len(lire(admin, "appels", limite=0)) == 1
    assert [a["duree_ms"] for a in lire(admin, "appels", limite=3)] == [0, 1, 2]
    erreurs = lire(admin, "appels", erreurs_seulement="true")
    assert [a["erreur"] for a in erreurs] == ["delai"]


def test_demandes_tronquees_et_laissees_en_texte(admin):
    joueur = creer_joueur("Curieux")
    balise = "<img src=x onerror=alert(1)>"
    DemandeBloquee.objects.create(
        utilisateur=joueur,
        source="guide",
        raison="injection",
        texte=balise + "a" * 200 + "FIN-CACHEE",
    )
    DemandeBloquee.objects.create(source="theme", raison="injection", texte="b" * 80)

    reponse = admin.get("/api/tableau-admin/demandes-bloquees")
    anonyme, longue = reponse.json()

    assert anonyme["pseudo"] is None
    assert anonyme["texte"] == "b" * 80
    assert longue["pseudo"] == "Curieux"
    assert len(longue["texte"]) == 80
    assert longue["texte"].startswith(balise)
    assert longue["texte"].endswith("…")
    assert "FIN-CACHEE" not in reponse.content.decode()


def test_plafond_des_demandes(admin):
    for _ in range(55):
        DemandeBloquee.objects.create(source="guide", raison="triche", texte="x")
    assert len(lire(admin, "demandes-bloquees")) == 20
    assert len(lire(admin, "demandes-bloquees", limite=1000)) == 50


@pytest.mark.parametrize("demande, obtenu", [(0, 1), (7, 7), (1000, 31)])
def test_plafond_des_jours(admin, demande, obtenu):
    assert len(lire(admin, "couts-par-jour", jours=demande)) == obtenu


@pytest.mark.parametrize("demande, obtenu", [(-5, 1), (7, 7), (1000, 90)])
def test_plafond_de_la_repartition(admin, demande, obtenu):
    assert lire(admin, "repartition", jours=demande)["jours"] == obtenu


def test_parametre_invalide(admin):
    reponse = admin.get("/api/tableau-admin/appels", {"limite": "beaucoup"})
    assert reponse.status_code == 422


def test_stock(admin):
    visible = creer_theme("La Crypte")
    masque = creer_theme("Le Grenier", masque=True)
    creer_enigme(visible, "suite")
    creer_enigme(visible, "suite")
    creer_enigme(visible, "suite", retiree=True)
    creer_enigme(masque, "balance")

    stock = lire(admin, "stock")
    disponibles = {e["type"]: e["disponibles"] for e in stock["enigmes"]}

    assert list(disponibles) == TYPES_CONNUS
    assert disponibles["suite"] == 2
    assert disponibles["balance"] == 0
    assert (stock["themes_visibles"], stock["themes_masques"]) == (1, 1)


def test_aucun_champ_sensible(admin):
    joueur = creer_joueur("Discret")
    appel_ia(utilisateur=joueur)
    DemandeBloquee.objects.create(
        utilisateur=joueur, source="guide", raison="triche", texte="la solution ?"
    )
    creer_enigme(creer_theme("La Crypte"), "suite")

    assert set(lire(admin, "appels")[0]) == {
        "id",
        "cree_le",
        "usage",
        "modele",
        "jetons",
        "cout",
        "duree_ms",
        "succes",
        "erreur",
    }
    assert set(lire(admin, "demandes-bloquees")[0]) == {
        "id",
        "cree_le",
        "source",
        "raison",
        "pseudo",
        "texte",
    }
    assert set(lire(admin, "joueurs")["joueurs"][0]) == {
        "pseudo",
        "palier",
        "appels",
        "cout",
        "part_quota",
    }
    for route in ROUTES:
        contenu = admin.get(f"/api/tableau-admin/{route}").content.decode()
        for interdit in ["@example.com", "pbkdf2", "password", "SOLUTION-SECRETE"]:
            assert interdit not in contenu
