import asyncio
import random

import pytest
from test_concurrence import CARTE, LLMLent

from manoir_agents import inventaire as inv
from manoir_agents import server
from manoir_agents.agents.items import tirer_butin
from manoir_agents.depot import Depot
from manoir_agents.regles import FORMULES, TAILLE_SAC

EPEE = {"id": "e1", "type": "arme", "niveau": 3, "rarete": "rare", "enchant": 0, "nom": "Lame", "description": "x", "aura": None, "stats": {"degats": 20}, "identifie": False}
GANTS = {"id": "g1", "type": "armure", "emplacement": "mains", "niveau": 3, "rarete": "epique", "enchant": 0, "nom": "Poignes", "description": "x", "aura": None, "stats": {"armure": 2}, "identifie": False}
FIOLE = {"id": "p1", "type": "potion", "sorte": "vie", "niveau": 3, "rarete": "commun", "enchant": 0, "nom": "Larme", "description": "x", "aura": None, "stats": {"soin": 40}, "identifie": False}


def sac(*objets, **matieres):
    return {"objets": list(objets), "matieres": matieres}


def test_masquer_garde_type_et_rarete_seulement():
    vu = inv.masquer(GANTS)
    assert vu["nom"] == "Gants inconnus"
    assert vu["rarete"] == "epique"
    assert vu["emplacement"] == "mains"
    assert vu["stats"] == {}
    assert vu["identifie"] is False
    assert "Poignes" not in str(vu)
    assert inv.masquer(FIOLE)["nom"] == "Potion inconnue"
    assert "sorte" not in inv.masquer(FIOLE)


def test_objet_ancien_est_identifie():
    ancien = {k: v for k, v in EPEE.items() if k != "identifie"}
    assert inv.masquer(ancien) == ancien


def test_identifier_consomme_un_parchemin():
    contenu, revele = inv.identifier(sac(EPEE, parchemin_identification=2), "e1", random.Random(1))
    assert revele["objet"]["nom"] == "Lame"
    assert contenu["objets"][0]["identifie"] is True
    assert contenu["matieres"] == {"parchemin_identification": 1}


def test_identifier_sans_parchemin_refuse():
    with pytest.raises(ValueError, match="parchemin d'identification"):
        inv.identifier(sac(EPEE), "e1", random.Random(1))


def test_identifier_deux_fois_refuse():
    contenu, _ = inv.identifier(sac(EPEE, parchemin_identification=2), "e1", random.Random(1))
    with pytest.raises(ValueError):
        inv.identifier(contenu, "e1", random.Random(1))


def test_parchemin_inconnu_revele_un_parchemin():
    contenu, revele = inv.identifier(sac(parchemin_identification=1, parchemin_inconnu=2), "m:parchemin_inconnu", random.Random(3))
    assert revele["matiere"] in ("parchemin_identification", "parchemin_arme", "parchemin_armure")
    assert contenu["matieres"]["parchemin_inconnu"] == 1
    assert sum(contenu["matieres"].values()) == 2


def test_objet_inconnu_inutilisable():
    with pytest.raises(ValueError, match="identifier"):
        inv.retirer_potion(sac(FIOLE), "p1")
    with pytest.raises(ValueError, match="identifier"):
        inv.enchanter_objet(sac(EPEE, parchemin_arme=1), "e1", random.Random(1))


def test_ranger_donne_une_case_a_chaque_cle():
    contenu = inv.ranger(sac(EPEE, GANTS, encre_de_sang=2))
    assert sorted(contenu["cases"].values()) == [0, 1, 2]
    assert set(contenu["cases"]) == {"e1", "g1", "m:encre_de_sang"}


def test_ranger_respecte_les_cases_et_nettoie():
    contenu = inv.ranger({**sac(EPEE, GANTS), "cases": {"e1": 7, "g1": 7, "disparu": 3, "x": 99}})
    assert contenu["cases"] == {"e1": 7, "g1": 0}


def test_sac_plein_laisse_le_reste_sans_case():
    objets = [{**EPEE, "id": f"o{i}"} for i in range(TAILLE_SAC + 2)]
    contenu = inv.ranger(sac(*objets))
    assert len(contenu["cases"]) == TAILLE_SAC


def test_deplacer_vers_case_vide_puis_echange():
    contenu = inv.ranger(sac(EPEE, GANTS))
    contenu = inv.deplacer(contenu, "e1", 10)
    assert contenu["cases"] == {"e1": 10, "g1": 1}
    contenu = inv.deplacer(contenu, "g1", 10)
    assert contenu["cases"] == {"g1": 10, "e1": 1}


@pytest.mark.parametrize("cle,case", [("absent", 0), ("e1", -1), ("e1", TAILLE_SAC)])
def test_deplacer_invalide(cle, case):
    with pytest.raises(ValueError):
        inv.deplacer(inv.ranger(sac(EPEE)), cle, case)


def test_jeter_objet_et_pile():
    contenu = inv.ranger(sac(EPEE, encre_de_sang=3))
    contenu = inv.jeter(contenu, "m:encre_de_sang")
    assert contenu["matieres"] == {}
    contenu = inv.jeter(contenu, "e1")
    assert contenu["objets"] == [] and contenu["cases"] == {}


def test_formule_identification_existe():
    assert FORMULES["parchemin_identification"] == {"poudre_d_os": 1, "encre_de_sang": 1}


def test_butin_peut_donner_des_parchemins_inconnus():
    tirages = [t for g in range(300) for t in tirer_butin(1, "boss", g)]
    assert any(t.get("matiere") == "parchemin_inconnu" for t in tirages)


@pytest.fixture
def serveur(monkeypatch):
    depot = Depot("sqlite://")
    monkeypatch.setattr(server, "depot", depot)
    monkeypatch.setattr(server, "client", LLMLent())
    depot.sauver_partie("p1", "j1", {"carte": CARTE, "quete": {}, "classe": "mage", "fouillees": []})
    return depot


def test_butin_arrive_masque_et_reste_cache(serveur):
    resultat = asyncio.run(server.butin("p1", "boss", 1))
    objets = [b for b in resultat["butin"] if b["type"] != "materiau"]
    assert objets and all(b["identifie"] is False and b["stats"] == {} for b in objets)
    assert all(o["identifie"] is False for o in asyncio.run(server.voir_inventaire("j1"))["objets"])
    assert all(o.get("identifie") is False and o["stats"] for o in serveur.inventaire("j1")["objets"])


def test_identifier_par_l_outil(serveur):
    serveur.sauver_inventaire("j1", sac(EPEE, parchemin_identification=1))
    resultat = asyncio.run(server.identifier("j1", "e1"))
    assert resultat["objet"]["nom"] == "Lame"
    assert resultat["inventaire"]["objets"][0]["stats"] == {"degats": 20}
    assert "erreur" in asyncio.run(server.identifier("j1", "e1"))


def test_depart_donne_des_parchemins_d_identification(serveur):
    resultat = asyncio.run(server.donner_depart("j3", "guerrier"))
    assert resultat["inventaire"]["matieres"]["parchemin_identification"] == 3
    assert all(o.get("identifie", True) for o in resultat["inventaire"]["objets"])


def test_deplacer_et_jeter_par_les_outils(serveur):
    serveur.sauver_inventaire("j1", sac(EPEE, encre_de_sang=1))
    assert asyncio.run(server.deplacer("j1", "e1", 12))["inventaire"]["cases"]["e1"] == 12
    assert "erreur" in asyncio.run(server.deplacer("j1", "e1", 40))
    sans = asyncio.run(server.jeter("j1", "m:encre_de_sang"))["inventaire"]
    assert sans["matieres"] == {} and sans["cases"] == {"e1": 12}
