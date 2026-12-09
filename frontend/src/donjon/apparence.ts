import { hasard } from './hasard'
import type { Classe } from './regles'

export const CURSEURS = {
  morpho: [-1, 1],
  carrure: [0.92, 1.08],
  corpulence: [-0.4, 1],
  muscle: [0, 1],
  taille: [0.94, 1.06],
  tete_largeur: [-1, 1],
  machoire: [-1, 1],
  nez: [-1, 1],
  yeux_ecart: [-1, 1],
  yeux_taille: [-1, 1],
  sourcils: [-1, 1],
  oreilles: [0, 1],
} as const

export type Curseur = keyof typeof CURSEURS

export const NOMS_CURSEURS: Record<Curseur, string> = {
  morpho: 'Masculin · Féminin',
  carrure: 'Carrure',
  corpulence: 'Corpulence',
  muscle: 'Musculature',
  taille: 'Taille',
  tete_largeur: 'Largeur de tête',
  machoire: 'Mâchoire',
  nez: 'Nez',
  yeux_ecart: 'Écart des yeux',
  yeux_taille: 'Taille des yeux',
  sourcils: 'Sourcils',
  oreilles: 'Oreilles pointues',
}

export const CURSEURS_CORPS: Curseur[] = ['morpho', 'carrure', 'corpulence', 'muscle', 'taille']
export const CURSEURS_VISAGE: Curseur[] = [
  'tete_largeur',
  'machoire',
  'nez',
  'yeux_ecart',
  'yeux_taille',
  'sourcils',
  'oreilles',
]

export const CHOIX = {
  coiffure: ['aucune', 'courte', 'longue', 'queue', 'crete', 'chignon', 'tresses'],
  barbe: ['aucune', 'courte', 'longue', 'moustache', 'bouc'],
  marque: ['aucune', 'cicatrice', 'peinture', 'tatouage'],
} as const

export type Choix = keyof typeof CHOIX

export const NOMS_CHOIX: Record<string, string> = {
  aucune: 'Aucune',
  courte: 'Courte',
  longue: 'Longue',
  queue: 'Queue',
  crete: 'Crête',
  chignon: 'Chignon',
  tresses: 'Tresses',
  moustache: 'Moustache',
  bouc: 'Bouc',
  cicatrice: 'Cicatrice',
  peinture: 'Peinture',
  tatouage: 'Tatouage',
}

export const PEAUX_HUMAINES = [
  '#f3d6c0',
  '#e8c19f',
  '#d9a878',
  '#c9a083',
  '#a8714b',
  '#8a5a3a',
  '#6b4229',
  '#4a2c1c',
]
export const PEAUX_DEMON = ['#a3242b', '#6e6a70', '#5a2a6e', '#1f1a22', '#c4501e']
export const CHEVEUX = [
  '#141418',
  '#3a2416',
  '#5a3a22',
  '#7a4a22',
  '#b07a3a',
  '#d9b26a',
  '#d9d4cc',
  '#8a1f2a',
]
export const YEUX = ['#3a2a1a', '#2e5a8a', '#3e7a4a', '#6a6a6a', '#b08a2a', '#ff4d5e']
export const PEINTURES = ['#b3262e', '#2e5a8a', '#e8e0cf', '#141418']

export type Couleur = 'peau' | 'cheveux' | 'yeux' | 'peinture'

export function couleursPour(classe: Classe): Record<Couleur, string[]> {
  return {
    peau: classe === 'demon' ? [...PEAUX_HUMAINES, ...PEAUX_DEMON] : PEAUX_HUMAINES,
    cheveux: CHEVEUX,
    yeux: YEUX,
    peinture: PEINTURES,
  }
}

export type Apparence = Record<Curseur, number> & {
  coiffure: string
  barbe: string
  marque: string
  couleurs: Record<Couleur, string>
}

export function apparenceNeutre(classe: Classe): Apparence {
  const couleurs = couleursPour(classe)
  return {
    morpho: 0,
    carrure: 1,
    corpulence: 0,
    muscle: 0,
    taille: 1,
    tete_largeur: 0,
    machoire: 0,
    nez: 0,
    yeux_ecart: 0,
    yeux_taille: 0,
    sourcils: 0,
    oreilles: 0,
    coiffure: 'aucune',
    barbe: 'aucune',
    marque: 'aucune',
    couleurs: {
      peau: couleurs.peau[0]!,
      cheveux: couleurs.cheveux[0]!,
      yeux: couleurs.yeux[0]!,
      peinture: couleurs.peinture[0]!,
    },
  }
}

export function apparenceAuHasard(classe: Classe, graine: number): Apparence {
  const tirer = hasard(graine * 2246822519 + 7)
  const entre = (a: number, b: number) => a + (b - a) * tirer()
  const parmi = <T>(liste: readonly T[]) => liste[Math.floor(tirer() * liste.length)]!
  const couleurs = couleursPour(classe)
  const peaux = classe === 'demon' ? PEAUX_DEMON : PEAUX_HUMAINES
  const morpho = tirer() < 0.5 ? entre(-1, -0.3) : entre(0.3, 1)
  return {
    morpho,
    carrure: entre(0.95, 1.05),
    corpulence: entre(-0.3, 0.5),
    muscle: entre(0, 0.7),
    taille: entre(0.96, 1.04),
    tete_largeur: entre(-0.5, 0.5),
    machoire: entre(-0.6, 0.6),
    nez: entre(-0.6, 0.6),
    yeux_ecart: entre(-0.5, 0.5),
    yeux_taille: entre(-0.5, 0.5),
    sourcils: entre(-0.7, 0.7),
    oreilles: classe === 'demon' ? entre(0.5, 1) : entre(0, 0.3),
    coiffure: parmi(CHOIX.coiffure.slice(1)),
    barbe: morpho < 0 && tirer() < 0.5 ? parmi(CHOIX.barbe.slice(1)) : 'aucune',
    marque: tirer() < 0.3 ? parmi(CHOIX.marque.slice(1)) : 'aucune',
    couleurs: {
      peau: parmi(peaux),
      cheveux: parmi(couleurs.cheveux),
      yeux: parmi(couleurs.yeux),
      peinture: parmi(couleurs.peinture),
    },
  }
}

export function normaliserApparence(
  classe: Classe,
  brute: Partial<Apparence> | null | undefined,
  graine = 0,
): Apparence {
  if (!brute || Object.keys(brute).length === 0) return apparenceAuHasard(classe, graine)
  const base = apparenceNeutre(classe)
  const resultat = { ...base, couleurs: { ...base.couleurs } }
  for (const nom of Object.keys(CURSEURS) as Curseur[]) {
    const [min, max] = CURSEURS[nom]
    const valeur = brute[nom]
    if (typeof valeur === 'number' && Number.isFinite(valeur))
      resultat[nom] = Math.min(max, Math.max(min, valeur))
  }
  for (const nom of Object.keys(CHOIX) as Choix[]) {
    const valeur = brute[nom]
    if (typeof valeur === 'string' && (CHOIX[nom] as readonly string[]).includes(valeur))
      resultat[nom] = valeur
  }
  const permises = couleursPour(classe)
  for (const nom of Object.keys(permises) as Couleur[]) {
    const valeur = brute.couleurs?.[nom]
    if (valeur && permises[nom].includes(valeur)) resultat.couleurs[nom] = valeur
  }
  return resultat
}

export function poidsMorph(a: Apparence): Record<string, number> {
  return {
    morpho_fem: Math.max(0, a.morpho),
    morpho_masc: Math.max(0, -a.morpho),
    carrure: (a.carrure - 1) / 0.08,
    corpulence: a.corpulence,
    muscle: a.muscle,
    tete_largeur: a.tete_largeur,
    machoire: a.machoire,
    nez: a.nez,
    yeux_ecart: a.yeux_ecart,
    yeux_taille: a.yeux_taille,
    sourcils: a.sourcils,
    oreilles: a.oreilles,
  }
}
