// Source unique des chiffres et des listes affichés sur la landing page.
// Les composants lisent ces tableaux : pour changer un chiffre, on ne modifie que ce fichier.

export type FamilleId = 'visuelle' | 'logique' | 'mecanique'

export const familles: { id: FamilleId; nom: string; description: string }[] = [
  { id: 'visuelle', nom: 'Visuelles', description: 'Observer, repérer, reconstituer.' },
  { id: 'logique', nom: 'Logiques', description: 'Raisonner, déduire, calculer.' },
  { id: 'mecanique', nom: 'Mécaniques', description: 'Manipuler un mécanisme jusqu’à l’ouvrir.' },
]

// `bientot: true` affichera un badge « Bientôt » sur le type.
// À renseigner quand la liste des types livrés sera décidée : pour l'instant, aucun badge.
export const typesEnigmes: { id: string; nom: string; famille: FamilleId; bientot: boolean }[] = [
  { id: 'objet-cache', nom: 'Objet caché', famille: 'visuelle', bientot: false },
  { id: 'differences', nom: 'Différences', famille: 'visuelle', bientot: false },
  { id: 'taquin', nom: 'Taquin', famille: 'visuelle', bientot: false },
  { id: 'suite', nom: 'Suite', famille: 'logique', bientot: false },
  { id: 'balance', nom: 'Balance', famille: 'logique', bientot: false },
  { id: 'recipients', nom: 'Récipients', famille: 'logique', bientot: false },
  { id: 'code-deduit', nom: 'Code déduit', famille: 'logique', bientot: false },
  { id: 'verite-mensonge', nom: 'Vérité ou mensonge', famille: 'logique', bientot: false },
  { id: 'leviers', nom: 'Leviers', famille: 'mecanique', bientot: false },
  { id: 'bougies', nom: 'Bougies', famille: 'mecanique', bientot: false },
  { id: 'tuyaux', nom: 'Tuyaux', famille: 'mecanique', bientot: false },
  { id: 'miroirs', nom: 'Miroirs', famille: 'mecanique', bientot: false },
]

// Sert aux titres du type « Jusqu'à 12 types d'énigmes ».
export const nombreTypes = typesEnigmes.length

export const progression = {
  niveauMax: 10,
  reussitesParNiveau: 4,
  indicesParEnigme: 3,
}

// Offres : noms, quotas et prix sont à définir. `null` = valeur pas encore décidée.
export const offres: {
  id: string
  nom: string | null
  quotaEnigmes24h: number | null
  prix: string | null
}[] = [
  { id: 'offre-1', nom: null, quotaEnigmes24h: null, prix: null },
  { id: 'offre-2', nom: null, quotaEnigmes24h: null, prix: null },
  { id: 'offre-3', nom: null, quotaEnigmes24h: null, prix: null },
]
