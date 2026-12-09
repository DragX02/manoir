import type { Classe } from './regles'
import type { Emplacement, Objet } from './types'

export const EMPLACEMENTS: Emplacement[] = ['tete', 'torse', 'mains', 'jambes', 'pieds']
export type { Emplacement }
export type Tenue = Partial<Record<Emplacement, string>> & { arme?: string }

export const NOMS_EMPLACEMENTS: Record<Emplacement | 'arme', string> = {
  arme: 'Arme',
  tete: 'Tête',
  torse: 'Torse',
  mains: 'Mains',
  jambes: 'Jambes',
  pieds: 'Pieds',
}

export const MODELE_PAR_RARETE: Record<string, string> = {
  commun: 'leger',
  rare: 'moyen',
  epique: 'lourd',
  legendaire: 'lourd',
}

type ObjetVisible = Pick<Objet, 'rarete'> & { modele?: string }

export function emplacementDe(objet: Pick<Objet, 'type' | 'emplacement'>): Emplacement | 'arme' {
  if (objet.type === 'arme') return 'arme'
  return objet.emplacement ?? 'torse'
}

export function modeleArmure(objet: ObjetVisible): string {
  return objet.modele ?? MODELE_PAR_RARETE[objet.rarete] ?? 'leger'
}

export function tenueDepuis(
  armures: Partial<Record<Emplacement, ObjetVisible | null>>,
  arme: Pick<Objet, 'rarete'> | null | undefined,
): Tenue {
  const tenue: Tenue = {}
  for (const emplacement of EMPLACEMENTS) {
    const objet = armures[emplacement]
    if (objet) tenue[emplacement] = modeleArmure(objet)
  }
  if (arme) tenue.arme = arme.rarete
  return tenue
}

export function tenueDeDepart(classe: Classe): Tenue {
  const tenue: Tenue = { arme: 'commun' }
  for (const emplacement of EMPLACEMENTS) tenue[emplacement] = `depart_${classe}`
  return tenue
}
