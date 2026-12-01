import type { Classe } from './regles'
import type { Vec3 } from './types'

export const HAUTEUR_HERO = 1.8
export const TETES = 5
export const TETE = HAUTEUR_HERO / TETES

export const OS = [
  'racine',
  'torse',
  'tete',
  'epaule_d',
  'coude_d',
  'epaule_g',
  'coude_g',
  'hanche_d',
  'genou_d',
  'hanche_g',
  'genou_g',
  'cape',
  'queue',
  'aile_d',
  'aile_g',
] as const

export type Os = (typeof OS)[number]

export const PARENT: Record<Os, Os | null> = {
  racine: null,
  torse: 'racine',
  tete: 'torse',
  epaule_d: 'torse',
  coude_d: 'epaule_d',
  epaule_g: 'torse',
  coude_g: 'epaule_g',
  hanche_d: 'racine',
  genou_d: 'hanche_d',
  hanche_g: 'racine',
  genou_g: 'hanche_g',
  cape: 'torse',
  queue: 'racine',
  aile_d: 'torse',
  aile_g: 'torse',
}

export type Matiere = 'mat' | 'metal' | 'lueur'

export type Forme = 'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'capsule'

export type PieceHero = {
  os: Os
  forme: Forme
  taille: Vec3
  position: Vec3
  rotation?: Vec3
  couleur: string
  matiere?: Matiere
  tissu?: boolean
}

export type Langage = 'carre' | 'triangle' | 'diagonale' | 'pointe' | 'rond' | 'masse'

export type DefinitionHero = {
  nom: string
  langage: Langage
  regle: string
  epaules: number
  corps: PieceHero[]
  arme: PieceHero[]
  variantes: PieceHero[][]
}

type Couleurs = {
  peau: string
  haut: string
  bas: string
  bottes: string
  yeux: string
  yeuxLueur?: boolean
}

export function positionsOs(epaules: number): Record<Os, Vec3> {
  return {
    racine: [0, 0.88, 0],
    torse: [0, 0.96, 0],
    tete: [0, 1.42, 0],
    epaule_d: [epaules, 1.34, 0],
    coude_d: [epaules + 0.01, 1.06, 0],
    epaule_g: [-epaules, 1.34, 0],
    coude_g: [-epaules - 0.01, 1.06, 0],
    hanche_d: [0.11, 0.84, 0],
    genou_d: [0.11, 0.46, 0],
    hanche_g: [-0.11, 0.84, 0],
    genou_g: [-0.11, 0.46, 0],
    cape: [0, 1.36, -0.14],
    queue: [0, 0.86, -0.14],
    aile_d: [0.12, 1.3, -0.14],
    aile_g: [-0.12, 1.3, -0.14],
  }
}

export const main = (epaules: number): Vec3 => [epaules + 0.02, 0.72, 0.04]

function p(
  os: Os,
  forme: Forme,
  taille: Vec3,
  position: Vec3,
  couleur: string,
  options: { rotation?: Vec3; matiere?: Matiere; tissu?: boolean } = {},
): PieceHero {
  return { os, forme, taille, position, couleur, ...options }
}

const miroirOs = (os: Os): Os =>
  os.endsWith('_d') ? (os.replace(/_d$/, '_g') as Os) : (os.replace(/_g$/, '_d') as Os)

function paire(piece: PieceHero): PieceHero[] {
  const [x, y, z] = piece.position
  const [rx, ry, rz] = piece.rotation ?? [0, 0, 0]
  return [
    piece,
    { ...piece, os: miroirOs(piece.os), position: [-x, y, z], rotation: [rx, -ry, -rz] },
  ]
}

function corps(c: Couleurs, e: number): PieceHero[] {
  return [
    p('tete', 'sphere', [0.165, 0.18, 0.165], [0, 1.62, 0], c.peau),
    p('tete', 'cylinder', [0.06, 0.1, 0.06], [0, 1.45, 0], c.peau),
    p('torse', 'box', [e * 2 - 0.08, 0.46, 0.26], [0, 1.18, 0], c.haut, { tissu: true }),
    p('racine', 'box', [e * 1.4, 0.2, 0.24], [0, 0.9, 0], c.bas),
    ...paire(p('epaule_d', 'capsule', [0.07, 0.16, 0.07], [e, 1.2, 0], c.haut, { tissu: true })),
    ...paire(p('coude_d', 'capsule', [0.062, 0.18, 0.062], [e + 0.01, 0.91, 0.01], c.haut)),
    ...paire(p('coude_d', 'sphere', [0.07, 0.07, 0.07], main(e), c.peau)),
    ...paire(p('hanche_d', 'capsule', [0.09, 0.2, 0.09], [0.11, 0.66, 0], c.bas)),
    ...paire(p('genou_d', 'capsule', [0.08, 0.22, 0.08], [0.11, 0.27, 0], c.bas)),
    ...paire(p('genou_d', 'box', [0.14, 0.12, 0.26], [0.11, 0.06, 0.04], c.bottes)),
    ...paire(
      p('tete', 'sphere', [0.025, 0.025, 0.025], [0.06, 1.64, 0.15], c.yeux, {
        matiere: c.yeuxLueur ? 'lueur' : 'mat',
      }),
    ),
  ]
}

const DEMI_TOUR = Math.PI
const QUART = Math.PI / 2

const guerrier = (): DefinitionHero => {
  const e = 0.3
  const acier = '#c8ced8'
  const rouge = '#c0392b'
  return {
    nom: 'Guerrier',
    langage: 'carre',
    regle: 'Carrés et masses lourdes : épaules à 2,2 têtes, spalières et bouclier rectangulaires.',
    epaules: e,
    corps: [
      ...corps(
        { peau: '#e0b48c', haut: '#b9c0cb', bas: '#3d424b', bottes: '#3d424b', yeux: '#1a1a1a' },
        e,
      ),
      p('tete', 'sphere', [0.18, 0.17, 0.18], [0, 1.68, 0], acier, { matiere: 'metal' }),
      p('tete', 'box', [0.24, 0.05, 0.05], [0, 1.6, 0.16], '#2a2e35'),
      ...paire(
        p('epaule_d', 'box', [0.27, 0.14, 0.3], [0.34, 1.43, 0], acier, { matiere: 'metal' }),
      ),
      p('torse', 'box', [0.3, 0.5, 0.03], [0, 1.0, 0.14], rouge, { tissu: true }),
      p('racine', 'box', [0.46, 0.07, 0.28], [0, 0.96, 0], '#7a5230'),
      p('cape', 'box', [0.5, 0.9, 0.03], [0, 0.95, -0.17], rouge, { tissu: true }),
      p('coude_g', 'box', [0.4, 0.5, 0.03], [-0.42, 0.98, 0.08], '#d4a73a', { matiere: 'metal' }),
      p('coude_g', 'box', [0.36, 0.46, 0.05], [-0.42, 0.98, 0.11], rouge, { tissu: true }),
      p('coude_g', 'sphere', [0.06, 0.06, 0.04], [-0.42, 0.98, 0.14], acier, { matiere: 'metal' }),
    ],
    arme: [
      p('coude_d', 'cylinder', [0.025, 0.16, 0.025], main(e), '#7a5230'),
      p('coude_d', 'box', [0.22, 0.04, 0.06], [e + 0.02, 0.8, 0.04], '#d4a73a', {
        matiere: 'metal',
      }),
      p('coude_d', 'box', [0.07, 0.8, 0.02], [e + 0.02, 1.22, 0.04], '#e3e7ee', {
        matiere: 'metal',
      }),
    ],
    variantes: [
      [p('tete', 'box', [0.04, 0.16, 0.3], [0, 1.88, -0.02], rouge, { tissu: true })],
      paire(
        p('tete', 'cone', [0.04, 0.16, 0.04], [0.17, 1.78, 0], '#e8e2d0', {
          rotation: [0, 0, -0.6],
        }),
      ),
    ],
  }
}

const mage = (): DefinitionHero => {
  const e = 0.24
  const robe = '#6a55d8'
  const sombre = '#3f3196'
  return {
    nom: 'Mage',
    langage: 'triangle',
    regle:
      'Triangle pointé vers le haut : robe évasée, chapeau pointu et bâton plus haut que la tête.',
    epaules: e,
    corps: [
      ...corps({ peau: '#e8c8a6', haut: robe, bas: sombre, bottes: '#2a2147', yeux: '#1a1a1a' }, e),
      p('racine', 'cone', [0.36, 0.82, 0.34], [0, 0.5, 0], robe, { tissu: true }),
      p('tete', 'cylinder', [0.36, 0.025, 0.36], [0, 1.77, 0], sombre, { tissu: true }),
      p('tete', 'cone', [0.17, 0.55, 0.17], [0, 2.06, -0.03], sombre, {
        rotation: [-0.12, 0, 0],
        tissu: true,
      }),
      p('tete', 'cone', [0.09, 0.24, 0.07], [0, 1.47, 0.13], '#ececec', {
        rotation: [DEMI_TOUR, 0, 0],
      }),
      p('racine', 'box', [0.36, 0.05, 0.28], [0, 1.0, 0], '#e0b43c', { matiere: 'metal' }),
    ],
    arme: [
      p('coude_d', 'cylinder', [0.03, 1.9, 0.03], [e + 0.02, 0.95, 0.06], '#7a5534'),
      p('coude_d', 'sphere', [0.11, 0.11, 0.11], [e + 0.02, 1.92, 0.06], '#b794ff', {
        matiere: 'lueur',
      }),
      p('coude_d', 'torus', [0.14, 0.03, 0.14], [e + 0.02, 1.92, 0.06], '#e0b43c', {
        matiere: 'metal',
      }),
    ],
    variantes: [
      [
        p('tete', 'sphere', [0.04, 0.04, 0.04], [0.07, 1.95, 0.1], '#ffe58a', {
          matiere: 'lueur',
        }),
        p('tete', 'sphere', [0.03, 0.03, 0.03], [-0.05, 2.1, 0.06], '#ffe58a', {
          matiere: 'lueur',
        }),
      ],
      [
        p('tete', 'torus', [0.13, 0.06, 0.13], [0, 1.44, 0], '#e0b43c', {
          rotation: [QUART, 0, 0],
          tissu: true,
        }),
      ],
    ],
  }
}

const rodeur = (): DefinitionHero => {
  const e = 0.26
  const vert = '#3f5e27'
  return {
    nom: 'Rôdeur',
    langage: 'diagonale',
    regle: 'Diagonales : capuche pointue vers l’arrière, carquois en biais dans le dos, arc long.',
    epaules: e,
    corps: [
      ...corps(
        { peau: '#d9a878', haut: '#5f8a3a', bas: '#6b4a2e', bottes: '#4a3220', yeux: '#1a1a1a' },
        e,
      ),
      p('tete', 'sphere', [0.18, 0.19, 0.16], [0, 1.67, -0.06], vert, { tissu: true }),
      p('tete', 'cone', [0.08, 0.24, 0.08], [0, 1.76, -0.22], vert, {
        rotation: [-1.25, 0, 0],
        tissu: true,
      }),
      p('cape', 'cone', [0.5, 1.05, 0.03], [0, 0.95, -0.36], vert, {
        rotation: [DEMI_TOUR - 0.45, 0, 0],
        tissu: true,
      }),
      p('torse', 'cylinder', [0.08, 0.72, 0.08], [0.14, 1.26, -0.21], '#8a5a32', {
        rotation: [0, 0, 0.6],
      }),
      p('torse', 'box', [0.05, 0.16, 0.012], [0.36, 1.56, -0.21], '#efe6c8', {
        rotation: [0, 0, 0.6],
      }),
      p('torse', 'box', [0.05, 0.16, 0.012], [0.31, 1.6, -0.19], '#c0392b', {
        rotation: [0, 0, 0.6],
      }),
      p('torse', 'box', [0.05, 0.16, 0.012], [0.4, 1.5, -0.19], '#efe6c8', {
        rotation: [0, 0, 0.6],
      }),
      p('racine', 'box', [0.38, 0.07, 0.28], [0, 0.96, 0], '#8a5a32'),
    ],
    arme: [
      p('coude_d', 'capsule', [0.022, 0.5, 0.022], [e + 0.06, 1.0, 0.04], '#8a6238', {
        rotation: [0, 0, -0.25],
      }),
      p('coude_d', 'capsule', [0.022, 0.5, 0.022], [e + 0.06, 0.48, 0.04], '#8a6238', {
        rotation: [0, 0, 0.25],
      }),
      p('coude_d', 'cylinder', [0.006, 1.02, 0.006], [e, 0.74, 0.04], '#efe6c8'),
    ],
    variantes: [
      [
        p('tete', 'box', [0.03, 0.14, 0.02], [0.1, 1.82, -0.1], '#c0392b', {
          rotation: [0, 0, -0.5],
        }),
      ],
      [p('tete', 'box', [0.24, 0.08, 0.05], [0, 1.56, 0.14], vert, { tissu: true })],
    ],
  }
}

const assassin = (): DefinitionHero => {
  const e = 0.22
  const sombre = '#2b2f3b'
  const echarpe = '#c42f3f'
  const lame = '#dfe3ea'
  return {
    nom: 'Assassin',
    langage: 'pointe',
    regle:
      'Pointes fines : silhouette étroite (1,2 tête d’épaules), capuche pointue, pans d’écharpe et dagues croisées dans le dos.',
    epaules: e,
    corps: [
      ...corps(
        {
          peau: '#c9a083',
          haut: '#3a3f4f',
          bas: sombre,
          bottes: '#1d2029',
          yeux: '#ff4d5e',
          yeuxLueur: true,
        },
        e,
      ),
      p('tete', 'sphere', [0.175, 0.19, 0.165], [0, 1.67, -0.04], sombre, { tissu: true }),
      p('tete', 'cone', [0.07, 0.26, 0.07], [0, 1.8, -0.18], sombre, {
        rotation: [-1.0, 0, 0],
        tissu: true,
      }),
      p('tete', 'box', [0.24, 0.09, 0.05], [0, 1.56, 0.15], sombre),
      p('tete', 'torus', [0.13, 0.08, 0.13], [0, 1.45, 0], echarpe, {
        rotation: [QUART, 0, 0],
        tissu: true,
      }),
      ...paire(
        p('cape', 'box', [0.09, 0.8, 0.02], [0.16, 1.12, -0.4], echarpe, {
          rotation: [0.95, 0, 0.45],
          tissu: true,
        }),
      ),
      ...paire(p('coude_d', 'box', [0.1, 0.12, 0.1], [e + 0.01, 0.9, 0], sombre)),
      p('racine', 'box', [0.32, 0.06, 0.26], [0, 0.96, 0], '#4a2a2a'),
      ...paire(
        p('torse', 'box', [0.04, 0.42, 0.015], [0.1, 1.2, -0.16], lame, {
          rotation: [0, 0, 0.6],
          matiere: 'metal',
        }),
      ),
    ],
    arme: [
      ...paire(
        p('coude_d', 'cone', [0.03, 0.36, 0.012], [e + 0.02, 0.72, 0.24], lame, {
          rotation: [QUART, 0, 0],
          matiere: 'metal',
        }),
      ),
      ...paire(p('coude_d', 'box', [0.11, 0.025, 0.03], [e + 0.02, 0.72, 0.07], '#4a4a4a')),
    ],
    variantes: [
      [
        p('cape', 'box', [0.07, 0.38, 0.02], [0, 0.95, -0.2], echarpe, {
          rotation: [0.45, 0, 0],
          tissu: true,
        }),
      ],
      [
        p('epaule_g', 'box', [0.14, 0.1, 0.18], [-0.24, 1.42, 0], '#8a8f99', {
          matiere: 'metal',
        }),
      ],
    ],
  }
}

const healer = (): DefinitionHero => {
  const e = 0.25
  const robe = '#f2ead6'
  const or = '#e0b43c'
  return {
    nom: 'Soigneur',
    langage: 'rond',
    regle: 'Cercles : auréole visible de haut, robe ronde, épaules arrondies, orbe lumineuse.',
    epaules: e,
    corps: [
      ...corps(
        { peau: '#edcaa8', haut: robe, bas: '#e6dcc3', bottes: '#a08a5e', yeux: '#1a1a1a' },
        e,
      ),
      p('racine', 'sphere', [0.3, 0.5, 0.28], [0, 0.55, 0], robe, { tissu: true }),
      p('tete', 'sphere', [0.17, 0.16, 0.17], [0, 1.68, -0.02], '#b07a3a'),
      p('tete', 'torus', [0.2, 0.04, 0.2], [0, 1.98, 0], '#ffe58a', {
        rotation: [QUART, 0, 0],
        matiere: 'lueur',
      }),
      ...paire(p('torse', 'box', [0.1, 0.72, 0.02], [0.1, 1.06, 0.14], or)),
      p('torse', 'box', [0.05, 0.18, 0.02], [0, 1.24, 0.135], or, { matiere: 'metal' }),
      p('torse', 'box', [0.14, 0.05, 0.02], [0, 1.28, 0.135], or, { matiere: 'metal' }),
      ...paire(p('epaule_d', 'sphere', [0.11, 0.09, 0.11], [e, 1.4, 0], robe, { tissu: true })),
    ],
    arme: [
      p('coude_g', 'sphere', [0.1, 0.1, 0.1], [-e - 0.02, 0.86, 0.12], '#fff2a8', {
        matiere: 'lueur',
      }),
      p('coude_g', 'torus', [0.13, 0.025, 0.13], [-e - 0.02, 0.86, 0.12], or, { matiere: 'metal' }),
    ],
    variantes: [
      [p('tete', 'sphere', [0.19, 0.18, 0.18], [0, 1.66, -0.05], '#e6dcc3', { tissu: true })],
      paire(
        p('aile_d', 'box', [0.03, 0.3, 0.22], [0.12, 1.32, -0.18], '#fff8e8', {
          rotation: [0.2, -0.5, -0.3],
        }),
      ),
    ],
  }
}

const demon = (): DefinitionHero => {
  const e = 0.32
  const peau = '#a3242b'
  const sombre = '#2a1d22'
  const os = '#e8e0cf'
  const lueur = '#ff3b4e'
  return {
    nom: 'Démon',
    langage: 'masse',
    regle:
      'Masse et pointes agressives : la plus grande envergure (ailes), cornes, queue terminée en pointe.',
    epaules: e,
    corps: [
      ...corps({ peau, haut: peau, bas: sombre, bottes: sombre, yeux: lueur, yeuxLueur: true }, e),
      ...paire(
        p('tete', 'cone', [0.05, 0.34, 0.05], [0.11, 1.84, -0.02], os, {
          rotation: [-0.7, 0, -0.5],
        }),
      ),
      ...paire(
        p('epaule_d', 'sphere', [0.14, 0.12, 0.14], [0.33, 1.44, 0], sombre, { matiere: 'metal' }),
      ),
      ...paire(
        p('aile_d', 'box', [0.04, 0.6, 0.62], [0.38, 1.42, -0.36], '#5a1a22', {
          rotation: [0.3, -0.7, -0.4],
        }),
      ),
      ...paire(
        p('aile_d', 'box', [0.03, 0.5, 0.46], [0.6, 1.16, -0.52], '#4a141b', {
          rotation: [0.1, -0.7, -0.8],
        }),
      ),
      p('queue', 'capsule', [0.05, 0.32, 0.05], [0, 0.82, -0.32], peau, {
        rotation: [1.0, 0, 0],
        tissu: true,
      }),
      p('queue', 'capsule', [0.04, 0.3, 0.04], [0, 0.6, -0.56], peau, {
        rotation: [0.6, 0, 0],
        tissu: true,
      }),
      p('queue', 'cone', [0.07, 0.16, 0.07], [0, 0.42, -0.66], lueur, {
        rotation: [2.6, 0, 0],
        matiere: 'lueur',
      }),
      p('torse', 'torus', [0.08, 0.03, 0.08], [0, 1.24, 0.135], lueur, { matiere: 'lueur' }),
      ...paire(
        p('coude_d', 'cone', [0.02, 0.12, 0.02], [e + 0.02, 0.62, 0.06], os, {
          rotation: [2.8, 0, 0],
        }),
      ),
    ],
    arme: [],
    variantes: [
      paire(
        p('tete', 'cone', [0.035, 0.18, 0.035], [0.07, 1.86, 0.06], os, {
          rotation: [-0.2, 0, -0.2],
        }),
      ),
      [
        p('tete', 'torus', [0.14, 0.05, 0.14], [0, 1.45, 0], sombre, {
          rotation: [QUART, 0, 0],
          matiere: 'metal',
        }),
      ],
    ],
  }
}

export const HEROS: Record<Classe, () => DefinitionHero> = {
  guerrier,
  mage,
  rodeur,
  assassin,
  healer,
  demon,
}
