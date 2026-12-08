import unicodedata

from django.conf import settings
from pydantic import BaseModel, ConfigDict

from game.ia import generer_json

from .mecaniques import MECANIQUES

SYSTEME = """Tu es le narrateur d'un jeu d'énigmes de dark fantasy dans un manoir infesté de vampires.
Le jeu fabrique lui-même chaque énigme et sa solution ; toi, tu la mets en scène.
Tu écris en français, à la deuxième personne, avec un ton gothique et sanglant, sans contenu sexuel ni enfant victime.
Tu ne révèles jamais la solution. Tu réponds uniquement avec du JSON conforme au schéma."""

CONSIGNE = """Thème de la partie : {nom}
Accroche du thème : {accroche}
Vampire qui règne ici : {antagoniste}
Pièces du lieu : {lieux}

Énigme n° {numero}, niveau {niveau} sur 10 : {nom_type}.
Ce que le jeu a préparé : {resume}
Difficulté : {difficulte}
{consigne_noms}
Écris :
- titre : moins de 6 mots ;
- mise_en_scene : 2 phrases qui placent cette énigme dans une pièce du thème, sans donner la solution ;
- indices : exactement 3 indices de moins de 20 mots, du plus vague au plus précis, sans jamais écrire la solution ;
- texte_succes : 1 phrase quand le joueur réussit."""


class HabillageIA(BaseModel):
    model_config = ConfigDict(extra="forbid")

    titre: str
    mise_en_scene: str
    noms: list[str]
    indices: list[str]
    texte_succes: str


def normaliser(texte):
    texte = unicodedata.normalize("NFD", texte.lower())
    return "".join(c for c in texte if unicodedata.category(c) != "Mn")


def raccourcir(texte, limite):
    texte = " ".join(texte.split())
    if len(texte) <= limite:
        return texte
    coupe = texte[:limite]
    fin = max(coupe.rfind(". "), coupe.rfind("! "), coupe.rfind("? "))
    if fin > limite * 0.5:
        return coupe[: fin + 1]
    return coupe.rsplit(" ", 1)[0] + "…"


def verifier_habillage(enigme):
    def verifier(habillage):
        problemes = []
        if len(habillage.noms) != enigme.noms:
            problemes.append(f"il faut exactement {enigme.noms} noms")
        if len({normaliser(n) for n in habillage.noms}) != len(habillage.noms):
            problemes.append("les noms doivent être tous différents")
        if any(not n.strip() or len(n) > 32 for n in habillage.noms):
            problemes.append("chaque nom doit faire entre 1 et 32 caractères")
        if len(habillage.indices) != 3:
            problemes.append("il faut exactement 3 indices")
        if any(len(i.split()) > 30 for i in habillage.indices):
            problemes.append("chaque indice doit faire moins de 20 mots")
        if not habillage.titre.strip() or not habillage.mise_en_scene.strip():
            problemes.append("le titre et la mise en scène sont obligatoires")
        texte = normaliser(
            " ".join([habillage.titre, habillage.mise_en_scene, *habillage.indices])
        )
        if any(normaliser(secret) in texte for secret in enigme.reponse_secrete):
            problemes.append("le texte révèle la solution")
        return problemes

    return verifier


def difficulte(niveau):
    if niveau <= 3:
        return "débutant, les indices peuvent guider franchement le joueur."
    if niveau <= 6:
        return "confirmé, les indices restent utiles mais demandent réflexion."
    return "expert, les indices sont subtils et allusifs, jamais évidents."


def habiller(enigme, theme, numero, utilisateur=None, fournisseur=None, modele=None):
    mecanique = MECANIQUES[enigme.type]
    if enigme.noms:
        consigne_noms = f"- noms : exactement {enigme.noms} noms courts et macabres pour les {mecanique.noms_de}, dans l'ordre ;"
    else:
        consigne_noms = "- noms : une liste vide."
    consigne = CONSIGNE.format(
        nom=theme.nom,
        accroche=theme.accroche,
        antagoniste=theme.antagoniste,
        lieux=", ".join(theme.lieux),
        numero=numero,
        niveau=enigme.niveau,
        nom_type=mecanique.nom,
        resume=enigme.resume_ia,
        consigne_noms=consigne_noms,
        difficulte=difficulte(enigme.niveau),
    )
    resultat = generer_json(
        HabillageIA,
        SYSTEME,
        consigne,
        "enigme",
        modele or settings.IA_MODELE_ENIGME,
        3000,
        utilisateur,
        verifier_habillage(enigme),
        fournisseur=fournisseur or settings.IA_FOURNISSEUR_ENIGME,
    )
    return {
        "titre": raccourcir(resultat.titre, 60),
        "mise_en_scene": raccourcir(resultat.mise_en_scene, 400),
        "noms": [raccourcir(n, 32) for n in resultat.noms],
        "indices": [raccourcir(i, 200) for i in resultat.indices],
        "texte_succes": raccourcir(resultat.texte_succes, 240),
    }
