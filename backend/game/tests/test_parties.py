import json
from types import SimpleNamespace

import pytest
from django.test import Client

from accounts.models import User
from game import ia
from game.enigmes import habillage, stock
from game.enigmes.catalogue import TYPES_CONNUS
from game.enigmes.mecaniques import generer
from game.models import AppelIA, EnigmeStockee, Partie, Resolution, Theme
from game.palette import contraste, verifier_palette

pytestmark = pytest.mark.django_db


class FausseIA:
    def __init__(self):
        self.appels = 0
        self.panne = False
        self.options = {}

    def habiller(self, enigme, theme, numero, utilisateur=None, **options):
        if self.panne:
            raise ia.ErreurIA("panne")
        self.appels += 1
        self.options = options
        return {
            "titre": f"Énigme {numero}",
            "mise_en_scene": f"Dans {theme.nom}, quelque chose attend.",
            "noms": [f"Nom {i}" for i in range(enigme.noms)],
            "indices": ["Vague.", "Plus précis.", "Très précis."],
            "texte_succes": "Le verrou cède.",
        }


@pytest.fixture
def fausse_ia(monkeypatch):
    fausse = FausseIA()
    monkeypatch.setattr(habillage, "habiller", fausse.habiller)
    return fausse


def creer_joueur(email="joueur@example.com"):
    return User.objects.create_user(
        email, email.split("@")[0], "Un-mot-de-passe-solide-42"
    )


@pytest.fixture
def joueur():
    return creer_joueur()


@pytest.fixture
def client(joueur):
    c = Client()
    c.force_login(joueur)
    return c


@pytest.fixture
def theme():
    return Theme.objects.create(
        nom="La Crypte",
        accroche="Une accroche assez longue.",
        description="x" * 40,
        ambiance="y" * 20,
        lieux=["Ossuaire", "Chapelle", "Caveau"],
        antagoniste="Comtesse Ysolde",
    )


def resoudre(partie):
    return stock.repondre(partie, partie.courante.solution)


def creer(client, corps):
    return client.post("/api/parties/", data=corps, content_type="application/json")


def poster(client, chemin, corps=None):
    return client.post(chemin, data=corps or {}, content_type="application/json")


def test_douze_types_par_categorie():
    categories = Client().get("/api/enigmes/types").json()
    assert [c["nom"] for c in categories] == [
        "Visuelles et observation",
        "Mathématiques et logique",
        "Manipulation et mécanismes",
    ]
    ids = [t["id"] for c in categories for t in c["types"]]
    assert ids == TYPES_CONNUS and len(ids) == 12


def test_pioche_dans_le_stock_sans_appel_ia(joueur, theme, fausse_ia):
    stock.precharger(theme, ["suite", "balance"], range(1, 2), 3)
    appels = fausse_ia.appels
    partie = stock.demarrer(joueur, theme, ["suite", "balance"])
    assert fausse_ia.appels == appels
    assert partie.courante.niveau == 1


def test_stock_vide_genere_tout_de_suite(joueur, theme, fausse_ia):
    partie = stock.demarrer(joueur, theme, ["leviers"])
    assert partie.courante.type == "leviers"
    assert fausse_ia.appels == 1


def test_quatre_reussites_pour_passer_au_niveau_suivant(joueur, theme, fausse_ia):
    partie = stock.demarrer(joueur, theme, ["suite", "lights_out"])
    for i in range(3):
        r = resoudre(partie)
        assert r["correct"] and not r["niveau_monte"]
        assert r["niveau"] == 1 and r["reussies_niveau"] == i + 1
    r = resoudre(partie)
    assert r["niveau_monte"] and r["niveau"] == 2 and r["reussies_niveau"] == 0
    assert r["enigme"]["niveau"] == 2
    for _ in range(4):
        r = resoudre(partie)
    assert r["niveau"] == 3
    assert partie.resolutions.count() == 8
    assert r["points"] == sum(x.points for x in partie.resolutions.all())


def test_jamais_deux_fois_la_meme_enigme(joueur, theme, fausse_ia):
    stock.precharger(theme, ["suite"], range(1, 2), 3)
    vues = set()
    partie = stock.demarrer(joueur, theme, ["suite"])
    for _ in range(3):
        vues.add(partie.courante_id)
        resoudre(partie)
    autre = stock.demarrer(joueur, theme, ["suite"])
    assert autre.courante_id not in vues
    assert Partie.objects.get(id=partie.id).statut == Partie.TERMINEE


def test_stock_partage_entre_joueurs(joueur, theme, fausse_ia):
    stock.demarrer(joueur, theme, ["taquin"])
    appels = fausse_ia.appels
    partie_b = stock.demarrer(creer_joueur("autre@example.com"), theme, ["taquin"])
    assert fausse_ia.appels == appels
    assert partie_b.theme.enigmes.count() == 1


def test_mauvaise_reponse(joueur, theme, fausse_ia):
    partie = stock.demarrer(joueur, theme, ["suite"])
    r = stock.repondre(partie, {"valeur": -999999})
    assert not r["correct"] and r["points"] == 0
    assert partie.erreurs == 1 and not Resolution.objects.exists()


def test_indices_baissent_les_points(joueur, theme, fausse_ia):
    partie = stock.demarrer(joueur, theme, ["suite"])
    plein = stock.vue(partie)["enigme"]["points_possibles"]
    stock.indice(partie)
    stock.indice(partie)
    v = stock.vue(partie)["enigme"]
    assert len(v["indices"]) == 2 and v["points_possibles"] < plein
    r = resoudre(partie)
    assert r["points_gagnes"] == v["points_possibles"]
    assert Resolution.objects.get().indices == 2


def test_worker_prepare_les_suivantes(joueur, theme, fausse_ia, settings):
    settings.ENIGMES_AVANCE = 3
    settings.ENIGMES_AVANCE_SUIVANT = 2
    partie = stock.demarrer(joueur, theme, ["suite", "balance"])
    faites = 0
    while stock.remplir_un():
        faites += 1
    assert faites == 5
    assert stock.disponibles(partie, 1).count() == 3
    assert stock.disponibles(partie, 2).count() == 2
    appels = fausse_ia.appels
    for _ in range(3):
        resoudre(partie)
    assert fausse_ia.appels == appels


def test_worker_ignore_les_parties_terminees(joueur, theme, fausse_ia):
    partie = stock.demarrer(joueur, theme, ["suite"])
    partie.statut = Partie.TERMINEE
    partie.save()
    assert stock.remplir_un() is None


def test_quota_atteint_passe_au_modele_de_secours(joueur, theme, fausse_ia, settings):
    settings.IA_FOURNISSEUR_ENIGME = "openrouter"
    settings.IA_MODELE_ENIGME = "deepseek/x"
    settings.IA_FOURNISSEUR_SECOURS = "ollama"
    settings.IA_MODELE_SECOURS = "ministral-3:latest"
    settings.IA_QUOTA_JOUR = 0
    partie = stock.demarrer(joueur, theme, ["suite"])
    assert partie.courante.modele == "ministral-3:latest"
    assert fausse_ia.options == {
        "fournisseur": "ollama",
        "modele": "ministral-3:latest",
    }


def test_quota_non_atteint_garde_le_modele_principal(
    joueur, theme, fausse_ia, settings
):
    settings.IA_FOURNISSEUR_ENIGME = "openrouter"
    settings.IA_MODELE_ENIGME = "deepseek/x"
    settings.IA_QUOTA_JOUR = 30
    partie = stock.demarrer(joueur, theme, ["suite"])
    assert partie.courante.modele == "deepseek/x"
    assert fausse_ia.options == {"fournisseur": "openrouter", "modele": "deepseek/x"}


def test_quota_sans_secours_donne_une_erreur_credit(joueur, theme, fausse_ia, settings):
    settings.IA_FOURNISSEUR_ENIGME = "openrouter"
    settings.IA_MODELE_SECOURS = ""
    settings.IA_QUOTA_JOUR = 0
    with pytest.raises(ia.ErreurIA) as erreur:
        stock.demarrer(joueur, theme, ["suite"])
    assert erreur.value.categorie == "credit"
    assert not Partie.objects.exists()


def test_panne_apres_reussite_puis_reprise(joueur, theme, fausse_ia):
    partie = stock.demarrer(joueur, theme, ["suite"])
    fausse_ia.panne = True
    with pytest.raises(ia.ErreurIA):
        resoudre(partie)
    partie.refresh_from_db()
    assert partie.points > 0 and partie.resolutions.count() == 1
    fausse_ia.panne = False
    stock.assurer_courante(partie)
    assert not partie.resolutions.filter(enigme=partie.courante).exists()


def test_api_complete(client, joueur, theme, fausse_ia):
    stock.precharger(theme, ["suite"], range(1, 3), 4)
    r = creer(client, {"theme_id": theme.id, "types": ["suite"]})
    assert r.status_code == 201
    v = r.json()
    assert "solution" not in json.dumps(v)
    assert v["niveau"] == 1 and v["par_niveau"] == 4 and v["theme"] == "La Crypte"
    assert v["palette"]["accent"] == "#b3122a"
    solution = EnigmeStockee.objects.get(id=int(v["enigme"]["id"])).solution
    r = poster(client, f"/api/parties/{v['id']}/reponse", {"reponse": solution}).json()
    assert r["correct"] and r["reussies_niveau"] == 1
    r = poster(client, f"/api/parties/{v['id']}/indice").json()
    assert r["enigme"]["indices_restants"] == 2
    assert (
        client.get(f"/api/parties/{v['id']}").json()["enigme"]["indices_restants"] == 2
    )


def test_api_erreurs(client, theme, fausse_ia):
    assert creer(client, {"theme_id": theme.id, "types": []}).status_code == 422
    r = creer(client, {"theme_id": theme.id, "types": ["suite", "pendu"]})
    assert r.status_code == 400
    assert r.json()["detail"] == "Un type d'énigme demandé n'existe pas."
    assert creer(client, {"theme_id": 999, "types": ["suite"]}).status_code == 404
    fausse_ia.panne = True
    r = creer(client, {"theme_id": theme.id, "types": ["suite"]})
    assert r.status_code == 503 and r.json()["categorie"] == "panne"
    assert not Partie.objects.exists()


def test_partie_d_un_autre_joueur(client, theme, fausse_ia):
    partie_id = creer(client, {"theme_id": theme.id, "types": ["taquin"]}).json()["id"]
    intrus = Client()
    intrus.force_login(creer_joueur("intrus@example.com"))
    assert intrus.get(f"/api/parties/{partie_id}").status_code == 404
    assert poster(intrus, f"/api/parties/{partie_id}/indice").status_code == 404


def test_connexion_obligatoire(theme):
    r = creer(Client(), {"theme_id": theme.id, "types": ["suite"]})
    assert r.status_code == 401


def test_habillage_par_l_ia(joueur, theme, monkeypatch, settings):
    settings.OPENROUTER_API_KEY = "cle-de-test"
    enigme = generer("verite_mensonge", 2, 7)
    noms = [f"Spectre {i}" for i in range(enigme.noms)]
    bon = {
        "titre": "Le tribunal",
        "mise_en_scene": "Des spectres gardent les portes.",
        "noms": noms,
        "indices": ["Un.", "Deux.", "Trois."],
        "texte_succes": "La bonne porte s'ouvre.",
    }
    sorties = [json.dumps({**bon, "noms": noms[:1]}), json.dumps(bon)]
    appels = []

    def create(**parametres):
        appels.append(parametres)
        return SimpleNamespace(
            choices=[
                SimpleNamespace(
                    finish_reason="stop",
                    message=SimpleNamespace(content=sorties.pop(0)),
                )
            ],
            usage=SimpleNamespace(
                prompt_tokens=300, completion_tokens=200, model_extra={"cost": 0.0001}
            ),
        )

    faux = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create))
    )
    monkeypatch.setattr(ia, "creer_client", lambda *_: faux)
    texte = habillage.habiller(enigme, theme, 1, joueur)
    assert texte["noms"] == noms
    assert "La Crypte" in appels[0]["messages"][1]["content"]
    assert "Comtesse Ysolde" in appels[0]["messages"][1]["content"]
    assert "exactement" in appels[1]["messages"][-1]["content"]
    assert AppelIA.objects.filter(usage="enigme").count() == 2


def test_habillage_qui_revele_la_solution_refuse():
    enigme = generer("objet_cache", 1, 3)
    code = enigme.solution["code"]
    texte = SimpleNamespace(
        titre="Le code",
        mise_en_scene=f"Le code est {code}.",
        noms=[],
        indices=["a", "b", "c"],
    )
    assert "le texte révèle la solution" in habillage.verifier_habillage(enigme)(texte)


def test_contraste():
    assert round(contraste("#000000", "#ffffff"), 1) == 21.0
    assert contraste("#777777", "#777777") == 1


def test_palette_trop_claire_refusee():
    palette = {
        "fond": "#f0f0f0",
        "panneau": "#000000",
        "sol": "#000000",
        "sol2": "#000000",
        "mur": "#000000",
        "accent": "#000000",
        "sur_accent": "#ffffff",
        "lueur": "#ffffff",
        "texte": "#ffffff",
    }
    problemes = verifier_palette(palette)
    assert any("fond doit rester très sombre" in p for p in problemes)
    assert any("texte sur fond" in p for p in problemes)


def test_ollama_sans_quota(joueur, theme, fausse_ia, settings):
    settings.IA_FOURNISSEUR_ENIGME = "ollama"
    settings.IA_QUOTA_JOUR = 0
    partie = stock.demarrer(joueur, theme, ["suite"])
    assert partie.courante is not None


def test_deux_fois_la_meme_enigme_jamais_stockee(joueur, theme, fausse_ia, monkeypatch):
    graines = iter([1, 1, 1, 2])
    monkeypatch.setattr(stock.random, "randrange", lambda _: next(graines))
    a = stock.fabriquer(theme, "suite", 1)
    b = stock.fabriquer(theme, "suite", 1)
    assert a.empreinte and a.empreinte != b.empreinte
    assert a.donnees != b.donnees


def test_enigme_deja_resolue_ailleurs_pas_reproposee(joueur, theme, fausse_ia):
    partie = stock.demarrer(joueur, theme, ["suite"])
    deja = partie.courante
    resoudre(partie)
    autre_theme = Theme.objects.create(
        nom="Le Beffroi",
        accroche="a",
        description="b",
        ambiance="c",
        lieux=["Cloche"],
        antagoniste="Baron",
    )
    copie = EnigmeStockee.objects.create(
        theme=autre_theme,
        type=deja.type,
        niveau=1,
        donnees=deja.donnees,
        solution=deja.solution,
        empreinte=deja.empreinte,
        titre="Copie",
        mise_en_scene="x",
        texte_succes="y",
    )
    nouvelle = stock.demarrer(joueur, autre_theme, ["suite"])
    assert nouvelle.courante_id != copie.id


def test_preparer_remplit_l_avance_de_la_partie(joueur, theme, fausse_ia, settings):
    settings.ENIGMES_AVANCE = 3
    settings.ENIGMES_AVANCE_SUIVANT = 2
    partie = stock.demarrer(joueur, theme, ["suite", "balance"])
    assert stock.preparer(partie.id) == 5
    assert stock.disponibles(partie, 1).count() == 3
    assert stock.disponibles(partie, 2).count() == 2
    assert stock.preparer(partie.id) == 0


def test_anticiper_lance_la_generation_apres_commit(
    joueur, theme, fausse_ia, settings, monkeypatch, django_capture_on_commit_callbacks
):
    settings.ENIGMES_GENERATION_FOND = True
    lancees = []
    monkeypatch.setattr(stock._file, "submit", lambda f, pid: lancees.append(pid))
    with django_capture_on_commit_callbacks(execute=True):
        partie = stock.demarrer(joueur, theme, ["suite"])
        resoudre(partie)
    assert lancees == [partie.id]
    stock._en_attente.discard(partie.id)


def test_client_ollama_sans_options_openrouter(joueur, theme, monkeypatch, settings):
    settings.IA_FOURNISSEUR_ENIGME = "ollama"
    enigme = generer("suite", 1, 3)
    appels = []

    def create(**parametres):
        appels.append(parametres)
        contenu = {
            "titre": "Le compte",
            "mise_en_scene": "Des chiffres saignent sur le mur.",
            "noms": [f"N{i}" for i in range(enigme.noms)],
            "indices": ["Un.", "Deux.", "Trois."],
            "texte_succes": "Bravo.",
        }
        return SimpleNamespace(
            choices=[
                SimpleNamespace(
                    finish_reason="stop",
                    message=SimpleNamespace(content=json.dumps(contenu)),
                )
            ],
            usage=None,
        )

    fournisseurs = []
    faux = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create))
    )
    monkeypatch.setattr(
        ia, "creer_client", lambda f="openrouter": fournisseurs.append(f) or faux
    )
    habillage.habiller(enigme, theme, 1, joueur)
    assert fournisseurs == ["ollama"]
    assert "extra_body" not in appels[0]


def test_url_ollama_avec_ou_sans_v1():
    assert ia.url_ollama("http://ollama:11434") == "http://ollama:11434/v1"
    assert ia.url_ollama("http://ollama:11434/v1/") == "http://ollama:11434/v1"


def test_client_ollama_envoie_les_identifiants(settings):
    settings.OLLAMA_URL = "https://ollama.example.com"
    settings.OLLAMA_CLIENT_ID = "id-test"
    settings.OLLAMA_CLIENT_SECRET = "secret-test"
    client = ia.creer_client("ollama")
    assert str(client.base_url).rstrip("/") == "https://ollama.example.com/v1"
    assert client.default_headers["CF-Access-Client-Id"] == "id-test"
    assert client.default_headers["CF-Access-Client-Secret"] == "secret-test"


def test_client_ollama_sans_identifiants(settings):
    settings.OLLAMA_CLIENT_ID = ""
    settings.OLLAMA_CLIENT_SECRET = ""
    client = ia.creer_client("ollama")
    assert "CF-Access-Client-Id" not in client.default_headers


@pytest.mark.parametrize(
    ("valeur", "attendu"),
    [
        ("ollama:ministral-3:3b", ("ollama", "ministral-3:3b")),
        ("openrouter:deepseek/x", ("openrouter", "deepseek/x")),
        ("ministral-3:3b", ("ollama", "ministral-3:3b")),
        ("qwen2.5:7b", ("ollama", "qwen2.5:7b")),
    ],
)
def test_prefixe_fournisseur_du_modele(valeur, attendu):
    from config.settings import separer_modele

    assert separer_modele(valeur, "ollama") == attendu
