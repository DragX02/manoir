import random
import re

from ..garde import encadrer, normaliser
from ..llm import ClientLLM, generer
from ..schemas import PlanCampagne, Solution
from ..skills import charger

CHAPITRES = 10

ETAPES = {
    1: ("Le seuil", "Prologue commun : Lyra accueille le héros. Le mystère est seulement évoqué par une rumeur."),
    2: ("Les murmures", "Une première piste concrète sur le mystère. Ouvre un fil narratif."),
    3: ("L'allié", "Le héros croise un allié possible, nommé dans le plan, qui lui demande quelque chose."),
    4: ("La fausse piste", "Les indices semblent accuser un innocent. Le joueur ne doit pas encore deviner le coupable."),
    5: ("Le miroir", "Révélation à mi-parcours : le mystère est plus grand que prévu. Ferme un fil, en ouvre un autre."),
    6: ("La trahison", "Quelqu'un trahit ou disparaît. Tiens compte des gardiens épargnés ou achevés."),
    7: ("Le pacte", "Lyra ou une puissance du manoir propose un pouvoir contre un prix."),
    8: ("La perte", "L'allié est en danger. Les choix passés du héros changent son sort."),
    9: ("La vérité", "Les derniers indices pointent vers le coupable sans le nommer."),
    10: ("Le Cœur du manoir", "Finale commune : le héros affronte le Gardien du Portail. L'énigme a pour réponse le nom du coupable."),
}

ORIGINES = {
    "heritier": "dernier héritier des Valcourt, revenu réclamer son nom",
    "chasseur": "chasseur de primes payé pour lever la malédiction",
    "erudit": "érudit obsédé par les archives interdites du manoir",
    "egare": "simple joueur aspiré par erreur, sans lien avec le manoir",
}

MYSTERES = [
    "Qui a maudit les Valcourt ?",
    "Qui a ouvert le portail la première fois ?",
    "Qui retient les âmes prisonnières du manoir ?",
]

NOMS_CLASSES = {
    "guerrier": "guerrier",
    "mage": "mage",
    "rodeur": "rôdeur",
    "assassin": "assassin",
    "healer": "soigneur",
    "demon": "démon",
}

PROLOGUE = (
    "Bienvenue au manoir Valcourt, {pseudo}. Un {classe} : charmant, ça mourra joliment. "
    "On murmure que tu es {origine}. Ici, chaque étage cache un morceau de vérité : {mystere} "
    "Dix étages te séparent du portail. Meurs une fois, et c'est fini. Moi, c'est Lyra. Je compte les morts."
)

BOSS_FINAL = "Le Gardien du Portail"

FINS = {
    "redemption": (
        "Le Gardien s'effondre. {coupable} n'était qu'un nom, et tu l'as prononcé sans haine. "
        "{allie} t'attend devant le portail : ceux que tu as épargnés ont tenu la porte ouverte. "
        "Lyra se tait, pour une fois. Tu passes, {pseudo}, et le manoir respire."
    ),
    "pacte": (
        "Le Gardien s'effondre, et son pouvoir coule dans tes veines. {coupable} est démasqué, "
        "mais tu as trop pris pour repartir léger. Lyra applaudit lentement. "
        "Le portail s'ouvre pour toi, {pseudo}, et se referme sur {allie}. Le manoir a un nouveau maître."
    ),
    "evasion": (
        "Le Gardien s'effondre. Tu cries le nom de {coupable} et les murs tremblent. "
        "Ni saint ni monstre, tu as fait ce qu'il fallait pour survivre. {allie} te regarde partir sans un mot. "
        "Lyra soupire : « Pas mal, {pseudo}. Pas mal du tout. » Le portail t'avale."
    ),
}

RECOMPENSES = {"a": ("parchemin_identification", 1), "b": ("encre_de_sang", 2)}

ROLE_SCENARISTE = charger("scenariste")
ROLE_SOLVEUR = charger("solveur")


def chapitre(etage: int) -> int:
    return (max(1, etage) - 1) % CHAPITRES + 1


def saison(etage: int) -> int:
    return (max(1, etage) - 1) // CHAPITRES + 1


def sans_balises(texte: str) -> str:
    return re.sub(r"[<>]", "", texte)


def pseudo_sur(pseudo: str) -> str:
    try:
        return encadrer(pseudo)
    except ValueError:
        return "le héros"


def nom_public(pseudo: str) -> str:
    propre = re.sub(r"[^\w-]", "", pseudo or "")[:20]
    return propre or "héros"


def comparable(texte: str) -> str:
    mots = normaliser(texte).replace("'", " ").replace("’", " ").split()
    return " ".join(m for m in mots if m not in {"le", "la", "les", "l", "un", "une", "de", "du", "des"})


async def planifier(client: ClientLLM, theme: str, fiche: dict, hasard: random.Random) -> dict:
    mystere = hasard.choice(MYSTERES)
    origine = ORIGINES.get(fiche.get("origine", ""), ORIGINES["egare"])
    consigne = (
        f"Thème : {encadrer(theme)}. Mystère imposé : {mystere} "
        f"Héros : {pseudo_sur(fiche.get('pseudo', ''))}, {NOMS_CLASSES.get(fiche.get('classe', ''), 'aventurier')}, {origine}."
    )
    plan = await generer(client, ROLE_SCENARISTE, consigne, PlanCampagne)
    if normaliser(plan.coupable) in normaliser(mystere):
        raise ValueError("le coupable est donne par le mystere")
    return {"mystere": mystere, **{k: sans_balises(v) if isinstance(v, str) else v for k, v in plan.model_dump().items()}}


def nouvelle_campagne(plan: dict, numero: int) -> dict:
    return {"saison": numero, "plan": plan, "chroniques": [], "drapeaux": {}, "fin": None}


def penchant(drapeaux: dict) -> dict:
    valeurs = list(drapeaux.values())
    return {"misericorde": valeurs.count("a"), "ambition": valeurs.count("b")}


def fin_choisie(drapeaux: dict) -> str:
    p = penchant(drapeaux)
    ecart = p["misericorde"] - p["ambition"]
    if ecart >= 2:
        return "redemption"
    if ecart <= -2:
        return "pacte"
    return "evasion"


def contexte_quete(campagne: dict, etage: int, fiche: dict) -> str:
    numero = chapitre(etage)
    titre, consigne = ETAPES[numero]
    plan = campagne["plan"]
    chroniques = campagne["chroniques"][-5:]
    resumes = " | ".join(sans_balises(c["resume"]) for c in chroniques) or "aucun étage encore"
    p = penchant(campagne["drapeaux"])
    origine = ORIGINES.get(fiche.get("origine", ""), ORIGINES["egare"])
    lignes = [
        f"Chapitre {numero}/{CHAPITRES} : {titre}. {consigne}",
        f"Mystère de la campagne : {plan['mystere']}",
        f"Allié possible : {plan['allie']}. Fils narratifs : {'; '.join(plan['fils'])}.",
        f"Héros : {pseudo_sur(fiche.get('pseudo', ''))}, {NOMS_CLASSES.get(fiche.get('classe', ''), 'aventurier')} niveau {int(fiche.get('niveau', 1))}, {origine}.",
        f"Choix passés : {p['misericorde']} fois la clémence, {p['ambition']} fois l'ambition.",
        f"<chronique>{resumes}</chronique>",
    ]
    if numero == CHAPITRES:
        lignes.append(f"La réponse de l'énigme est exactement : {plan['coupable']}. Le boss s'appelle {BOSS_FINAL}.")
    else:
        lignes.append("Ne nomme jamais le coupable de la campagne.")
    return "\n".join(lignes)


def imposer(quete: dict, campagne: dict, etage: int, fiche: dict) -> dict:
    numero = chapitre(etage)
    plan = campagne["plan"]
    if numero == 1:
        quete["intro"] = PROLOGUE.format(
            pseudo=nom_public(fiche.get("pseudo", "")),
            classe=NOMS_CLASSES.get(fiche.get("classe", ""), "aventurier"),
            origine=ORIGINES.get(fiche.get("origine", ""), ORIGINES["egare"]),
            mystere=plan["mystere"],
        )
    if numero == CHAPITRES:
        if comparable(plan["coupable"]) in comparable(quete["enigme"]):
            raise ValueError("l'enigme finale contient sa reponse")
        quete["boss"] = BOSS_FINAL
        quete["reponse"] = normaliser(plan["coupable"])
    elif comparable(plan["coupable"]) and comparable(plan["coupable"]) in comparable(" ".join([quete["intro"], quete["enigme"], quete["avancee"]])):
        raise ValueError("la quete nomme le coupable trop tot")
    return quete


async def resoluble(client: ClientLLM, quete: dict) -> bool:
    indices = " | ".join(sans_balises(i["texte"]) for i in quete["indices"])
    consigne = f"<chronique>Indices : {indices}</chronique>\nÉnigme : {sans_balises(quete['enigme'])}"
    try:
        solution = await generer(client, ROLE_SOLVEUR, consigne, Solution)
    except ValueError:
        return False
    return comparable(solution.reponse) == comparable(quete["reponse"])


def resume(etage: int, quete: dict, choix: dict) -> str:
    gardiens = []
    for indice in quete["indices"]:
        decision = choix.get(indice["salle_id"])
        etat = {"a": "grâce accordée", "b": "pouvoir pris"}.get(decision, "combat gagné")
        gardiens.append(f"{indice['sous_boss']} ({etat})")
    texte = f"Étage {etage}, {quete['titre']} : {', '.join(gardiens)} ; boss {quete['boss']}. {quete['avancee']}"
    return sans_balises(texte)[:400]


def epilogue(campagne: dict, pseudo: str) -> dict:
    fin = fin_choisie(campagne["drapeaux"])
    plan = campagne["plan"]
    texte = FINS[fin].format(coupable=plan["coupable"], allie=plan["allie"], pseudo=nom_public(pseudo))
    return {"fin": fin, "texte": texte}


def version_joueur(campagne: dict | None, etage: int | None = None) -> dict | None:
    if campagne is None:
        return None
    numero = chapitre(etage) if etage else min(len(campagne["chroniques"]) + 1, CHAPITRES)
    vue = {
        "saison": campagne["saison"],
        "chapitre": numero,
        "chapitres": CHAPITRES,
        "etape": ETAPES[numero][0],
        "mystere": campagne["plan"]["mystere"],
        "chroniques": [{"etage": c["etage"], "titre": c["titre"], "resume": c["resume"]} for c in campagne["chroniques"]],
        "penchant": penchant(campagne["drapeaux"]),
        "fin": campagne["fin"],
    }
    if campagne["fin"]:
        vue["coupable"] = campagne["plan"]["coupable"]
    return vue
