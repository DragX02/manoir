import type { Component } from 'vue'
import EnigmeBalance from '@/components/enigmes/EnigmeBalance.vue'
import EnigmeCodeDeduit from '@/components/enigmes/EnigmeCodeDeduit.vue'
import EnigmeDifferences from '@/components/enigmes/EnigmeDifferences.vue'
import EnigmeLeviers from '@/components/enigmes/EnigmeLeviers.vue'
import EnigmeLightsOut from '@/components/enigmes/EnigmeLightsOut.vue'
import EnigmeMiroirs from '@/components/enigmes/EnigmeMiroirs.vue'
import EnigmeObjetCache from '@/components/enigmes/EnigmeObjetCache.vue'
import EnigmeRecipients from '@/components/enigmes/EnigmeRecipients.vue'
import EnigmeSuite from '@/components/enigmes/EnigmeSuite.vue'
import EnigmeTaquin from '@/components/enigmes/EnigmeTaquin.vue'
import EnigmeTuyaux from '@/components/enigmes/EnigmeTuyaux.vue'
import EnigmeVerite from '@/components/enigmes/EnigmeVerite.vue'

export type Famille = 'visuelle' | 'logique' | 'mecanique'

export type TypeEnigme = {
  slug: string
  nom: string
  famille: Famille
  description: string
  composant: Component
}

export const FAMILLES: Record<Famille, string> = {
  visuelle: 'Visuelles et observation',
  logique: 'Mathématiques et logique',
  mecanique: 'Manipulation et mécanismes',
}

export const TYPES: TypeEnigme[] = [
  {
    slug: 'objet_cache',
    nom: 'Objet caché',
    famille: 'visuelle',
    description: 'Un code gravé quelque part dans le décor.',
    composant: EnigmeObjetCache,
  },
  {
    slug: 'differences',
    nom: 'Différences',
    famille: 'visuelle',
    description: 'Deux vitraux presque identiques.',
    composant: EnigmeDifferences,
  },
  {
    slug: 'taquin',
    nom: 'Taquin',
    famille: 'visuelle',
    description: 'Un tableau découpé à remettre en ordre.',
    composant: EnigmeTaquin,
  },
  {
    slug: 'suite',
    nom: 'Suite logique',
    famille: 'logique',
    description: 'Trouver le nombre suivant.',
    composant: EnigmeSuite,
  },
  {
    slug: 'balance',
    nom: 'Balance',
    famille: 'logique',
    description: 'Équilibrer les plateaux.',
    composant: EnigmeBalance,
  },
  {
    slug: 'recipients',
    nom: 'Récipients',
    famille: 'logique',
    description: 'Obtenir la quantité exacte de sang.',
    composant: EnigmeRecipients,
  },
  {
    slug: 'code_deduit',
    nom: 'Code déduit',
    famille: 'logique',
    description: 'Déduire la combinaison d’un cadenas.',
    composant: EnigmeCodeDeduit,
  },
  {
    slug: 'verite_mensonge',
    nom: 'Vérité ou mensonge',
    famille: 'logique',
    description: 'Des gardiens menteurs et une seule bonne porte.',
    composant: EnigmeVerite,
  },
  {
    slug: 'leviers',
    nom: 'Leviers',
    famille: 'mecanique',
    description: 'Reproduire le motif des lanternes.',
    composant: EnigmeLeviers,
  },
  {
    slug: 'lights_out',
    nom: 'Bougies',
    famille: 'mecanique',
    description: 'Tout éteindre, chaque souffle touche les voisines.',
    composant: EnigmeLightsOut,
  },
  {
    slug: 'tuyaux',
    nom: 'Tuyaux',
    famille: 'mecanique',
    description: 'Faire couler le sang jusqu’à l’autel.',
    composant: EnigmeTuyaux,
  },
  {
    slug: 'miroirs',
    nom: 'Miroirs',
    famille: 'mecanique',
    description: 'Guider le rayon de lune jusqu’au cristal.',
    composant: EnigmeMiroirs,
  },
]

export const PAR_SLUG = Object.fromEntries(TYPES.map((t) => [t.slug, t]))
