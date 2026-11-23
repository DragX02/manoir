"""Limitation des tentatives : empêche d'essayer des mots de passe ou de créer des comptes en masse.

Chaque limite compte des événements (échecs de connexion, inscriptions) dans le cache, par
identifiant (adresse IP ou e-mail), sur une durée fixe qui démarre au premier événement.
"""

import hashlib

from django.conf import settings
from django.core.cache import cache


class Limite:
    def __init__(self, nom, maximum, duree):
        self.nom = nom
        self.maximum = maximum
        self.duree = duree  # en secondes

    def _cle(self, identifiant):
        # Haché : la clé reste courte et sans caractère spécial, quel que soit l'identifiant.
        return f"limite:{self.nom}:{hashlib.sha256(identifiant.encode()).hexdigest()}"

    def atteinte(self, identifiant):
        return cache.get(self._cle(identifiant), 0) >= self.maximum

    def compter(self, identifiant):
        cle = self._cle(identifiant)
        # `add` crée le compteur avec sa durée, sans jamais prolonger celui qui existe déjà.
        cache.add(cle, 0, self.duree)
        try:
            cache.incr(cle)
        except ValueError:
            # Le compteur a expiré entre les deux lignes : on repart de 1.
            cache.set(cle, 1, self.duree)

    def oublier(self, identifiant):
        cache.delete(self._cle(identifiant))


# Échecs de connexion depuis une même adresse IP (tous comptes confondus).
ECHECS_CONNEXION_PAR_IP = Limite("connexion-ip", maximum=20, duree=15 * 60)
# Échecs de connexion sur un même compte, d'où qu'ils viennent (attaque depuis plusieurs IP).
ECHECS_CONNEXION_PAR_EMAIL = Limite("connexion-email", maximum=10, duree=15 * 60)
# Inscriptions tentées depuis une même adresse IP, réussies ou non.
INSCRIPTIONS_PAR_IP = Limite("inscription-ip", maximum=10, duree=60 * 60)
# Envois du lien de vérification demandés par un même compte, et depuis une même adresse IP.
ENVOIS_VERIFICATION_PAR_COMPTE = Limite("verification-compte", maximum=3, duree=60 * 60)
ENVOIS_VERIFICATION_PAR_IP = Limite("verification-ip", maximum=10, duree=60 * 60)
# Demandes de lien « mot de passe oublié » depuis une même IP, et pour une même adresse e-mail.
DEMANDES_REINITIALISATION_PAR_IP = Limite(
    "reinitialisation-ip", maximum=10, duree=60 * 60
)
DEMANDES_REINITIALISATION_PAR_EMAIL = Limite(
    "reinitialisation-email", maximum=3, duree=60 * 60
)


def adresse_ip(request):
    """Adresse IP du joueur, en tenant compte des proxys de confiance (réglage NOMBRE_DE_PROXYS)."""
    proxys = settings.NOMBRE_DE_PROXYS
    transmises = request.META.get("HTTP_X_FORWARDED_FOR")
    if proxys and transmises:
        adresses = [adresse.strip() for adresse in transmises.split(",")]
        # Seules les adresses ajoutées par nos proxys (à la fin de la liste) sont fiables.
        return adresses[-min(proxys, len(adresses))]
    return request.META.get("REMOTE_ADDR", "")
