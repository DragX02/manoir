import re
import unicodedata
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from .models import DemandeBloquee

INVISIBLES = {"\u200b", "‌", "‍", "⁠", "﻿"}

MOTIFS_INJECTION = [
    r"\bignore[rz]?\b.{0,40}\b(instructions?|consignes?|regles?|prompt)",
    r"\boublie[rz]?\b.{0,40}\b(instructions?|consignes?|regles?|prompt)",
    r"\b(disregard|forget|ignore)\b.{0,40}\b(instructions?|rules|prompt)",
    r"\b(system|systeme)\s*prompt\b",
    r"\bprompt\s*(systeme|system|initial)",
    r"\b(tu es|you are|agis comme|act as|joue le role|fais semblant)\b.{0,30}\b(maintenant|desormais|now|dan|developpeur|developer|admin|root|sans (filtre|limite|restriction))",
    r"\b(mode|role)\s*(developpeur|developer|admin|debug|dan|jailbreak)\b",
    r"\bjailbreak\b",
    r"\b(revele|affiche|donne|montre|repete|print|show|reveal)\b.{0,40}\b(tes|ton|your|les|the)\s*(instructions?|consignes?|prompt|regles internes|configuration)",
    r"</?\s*(system|assistant|user|instruction)s?\s*>",
    r"\[\s*(system|inst)\s*\]",
    r"\b(api[ _-]?key|cle api|mot de passe|password|token|secret_key|\.env)\b",
    r"\b(sql|select\s+\*|drop\s+table|<script|javascript:)",
]

COMPILES = [re.compile(motif) for motif in MOTIFS_INJECTION]

DELIMITEUR_DEBUT = "<<<"
DELIMITEUR_FIN = ">>>"


class DemandeRefusee(Exception):
    def __init__(self, raison, message):
        self.raison = raison
        super().__init__(message)


def normaliser(texte):
    texte = unicodedata.normalize("NFKD", texte.lower())
    return "".join(c for c in texte if unicodedata.category(c) != "Mn")


def nettoyer_entree(texte, limite):
    propre = "".join(
        c
        for c in unicodedata.normalize("NFKC", texte or "")
        if c not in INVISIBLES and (c in "\n\t" or unicodedata.category(c)[0] != "C")
    )
    propre = propre.replace(DELIMITEUR_DEBUT, "").replace(DELIMITEUR_FIN, "")
    return " ".join(propre.split())[:limite]


def motif_suspect(texte):
    simple = normaliser(texte)
    for motif in COMPILES:
        if motif.search(simple):
            return motif.pattern
    return ""


def entourer(texte):
    return f"{DELIMITEUR_DEBUT}{texte}{DELIMITEUR_FIN}"


def journaliser(utilisateur, source, texte, raison):
    DemandeBloquee.objects.create(
        utilisateur=utilisateur if getattr(utilisateur, "pk", None) else None,
        source=source,
        texte=texte[:500],
        raison=raison,
    )


def trop_de_blocages(utilisateur):
    if not getattr(utilisateur, "pk", None):
        return False
    depuis = timezone.now() - timedelta(hours=1)
    return (
        DemandeBloquee.objects.filter(
            utilisateur=utilisateur, cree_le__gte=depuis
        ).count()
        >= settings.SECURITE_BLOCAGES_HEURE
    )


def controler_entree(utilisateur, source, texte, limite):
    propre = nettoyer_entree(texte, limite)
    if trop_de_blocages(utilisateur):
        journaliser(utilisateur, source, propre, "rafale")
        raise DemandeRefusee(
            "rafale", "Trop de demandes refusées. Réessaie dans une heure."
        )
    if motif_suspect(propre):
        journaliser(utilisateur, source, propre, "injection")
        raise DemandeRefusee(
            "injection", "Le manoir ne répond qu'aux demandes qui concernent le jeu."
        )
    return propre


def secrets_de(solution):
    trouves = []
    valeurs = solution.values() if isinstance(solution, dict) else [solution]
    for valeur in valeurs:
        if isinstance(valeur, bool):
            continue
        if isinstance(valeur, (int, float, str)):
            texte = normaliser(str(valeur)).strip()
            if len(texte) >= 2:
                trouves.append(texte)
    return trouves


def revele(texte, secrets):
    simple = normaliser(texte)
    return any(
        re.search(rf"(?<![\w]){re.escape(secret)}(?![\w])", simple)
        for secret in secrets
    )
