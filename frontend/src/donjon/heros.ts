import type { Classe } from './regles'
import type { Asset, Piece, Vec3 } from './types'

type Couleurs = { peau: string; haut: string; bas: string; bottes: string; yeux?: string }

type Hero = { nom: string; corps: Piece[]; arme: Piece[]; emission: string | null }

const MAIN_ARME: Vec3 = [0.31, 0.84, 0.04]

function piece(
  forme: Piece['forme'],
  taille: Vec3,
  position: Vec3,
  couleur: string,
  rotation: Vec3 = [0, 0, 0],
  metal = 0,
  rugosite = 0.75,
): Piece {
  return { forme, taille, position, rotation, couleur, metal, rugosite }
}

function paire(p: Piece): Piece[] {
  const [x, y, z] = p.position
  const [rx, ry, rz] = p.rotation ?? [0, 0, 0]
  return [p, { ...p, position: [-x, y, z], rotation: [rx, -ry, -rz] }]
}

function humanoide(c: Couleurs, metal = 0): Piece[] {
  return [
    piece('sphere', [0.15, 0.17, 0.15], [0, 1.62, 0], c.peau),
    piece('cylinder', [0.06, 0.1, 0.06], [0, 1.47, 0], c.peau),
    piece('box', [0.44, 0.5, 0.24], [0, 1.2, 0], c.haut, [0, 0, 0], metal, metal ? 0.35 : 0.75),
    piece('box', [0.38, 0.18, 0.22], [0, 0.88, 0], c.bas),
    ...paire(piece('capsule', [0.065, 0.42, 0.065], [0.29, 1.12, 0], c.haut, [0, 0, 0.08])),
    ...paire(piece('sphere', [0.06, 0.06, 0.06], [0.31, 0.84, 0.02], c.peau)),
    ...paire(piece('capsule', [0.085, 0.55, 0.085], [0.11, 0.46, 0], c.bas)),
    ...paire(piece('box', [0.13, 0.14, 0.24], [0.11, 0.07, 0.04], c.bottes)),
    ...paire(piece('sphere', [0.022, 0.022, 0.022], [0.055, 1.64, 0.135], c.yeux ?? '#111111')),
  ]
}

const ceinture = (couleur: string) => piece('box', [0.42, 0.06, 0.26], [0, 0.98, 0], couleur)
const cape = (couleur: string) =>
  piece('box', [0.46, 0.85, 0.03], [0, 1.0, -0.15], couleur, [0.08, 0, 0])

const HEROS: Record<Classe, Hero> = {
  guerrier: {
    nom: 'Guerrier',
    emission: null,
    corps: [
      ...humanoide({ peau: '#d9b08c', haut: '#8a8f99', bas: '#4a4f57', bottes: '#3a3d44' }, 0.8),
      piece('sphere', [0.17, 0.15, 0.17], [0, 1.69, 0], '#9aa0aa', [0, 0, 0], 0.85, 0.3),
      piece('box', [0.22, 0.05, 0.05], [0, 1.6, 0.14], '#2a2d33', [0, 0, 0], 0.6, 0.4),
      piece('box', [0.03, 0.12, 0.26], [0, 1.86, -0.02], '#b3261e'),
      ...paire(
        piece('sphere', [0.12, 0.09, 0.12], [0.3, 1.42, 0], '#9aa0aa', [0, 0, 0], 0.85, 0.3),
      ),
      ceinture('#5a3a22'),
      cape('#6e1712'),
      piece('cylinder', [0.24, 0.04, 0.24], [-0.4, 1.02, 0.06], '#6e1712', [Math.PI / 2, 0, 0]),
      piece('sphere', [0.06, 0.06, 0.04], [-0.4, 1.02, 0.09], '#c9a227', [0, 0, 0], 0.9, 0.3),
    ],
    arme: [
      piece('cylinder', [0.02, 0.14, 0.02], [0.31, 0.78, 0.12], '#5a3a22'),
      piece('box', [0.18, 0.03, 0.05], [0.31, 0.86, 0.12], '#c9a227', [0, 0, 0], 0.9, 0.3),
      piece('box', [0.05, 0.75, 0.015], [0.31, 1.25, 0.12], '#cfd3da', [0, 0, 0], 0.95, 0.2),
    ],
  },
  mage: {
    nom: 'Mage',
    emission: '#8b5cf6',
    corps: [
      ...humanoide({ peau: '#e0c3a3', haut: '#3b2f6b', bas: '#2a1f5c', bottes: '#1f1a2e' }),
      piece('cone', [0.32, 0.75, 0.3], [0, 0.55, 0], '#3b2f6b'),
      piece('cylinder', [0.27, 0.02, 0.27], [0, 1.77, 0], '#2a1f5c'),
      piece('cone', [0.15, 0.45, 0.15], [0, 2.0, -0.02], '#2a1f5c', [-0.15, 0, 0]),
      piece('cone', [0.08, 0.22, 0.06], [0, 1.45, 0.11], '#d8d8d8', [Math.PI, 0, 0]),
      ceinture('#c9a227'),
    ],
    arme: [
      piece('cylinder', [0.025, 1.7, 0.025], [0.34, 0.9, 0.1], '#6b4a2b'),
      piece('sphere', [0.09, 0.09, 0.09], [0.34, 1.82, 0.1], '#8b5cf6'),
      piece('torus', [0.12, 0.03, 0.12], [0.34, 1.82, 0.1], '#c9a227', [0, 0, 0], 0.9, 0.3),
    ],
  },
  rodeur: {
    nom: 'Rôdeur',
    emission: null,
    corps: [
      ...humanoide({ peau: '#d6a77a', haut: '#4a5a2f', bas: '#3b3226', bottes: '#2b2118' }),
      piece('sphere', [0.17, 0.19, 0.16], [0, 1.67, -0.06], '#2f4020'),
      piece('cone', [0.08, 0.2, 0.08], [0, 1.76, -0.18], '#2f4020', [-1.2, 0, 0]),
      cape('#2f4020'),
      ceinture('#5a3a22'),
      piece('cylinder', [0.07, 0.5, 0.07], [0.12, 1.25, -0.2], '#5a3a22', [0, 0, 0.4]),
      piece('box', [0.04, 0.1, 0.01], [0.24, 1.52, -0.2], '#e8e2c8', [0, 0, 0.4]),
      piece('box', [0.04, 0.1, 0.01], [0.2, 1.54, -0.18], '#b3261e', [0, 0, 0.4]),
    ],
    arme: [
      piece('capsule', [0.02, 0.5, 0.02], [0.36, 1.24, 0.1], '#6b4a2b', [0, 0, -0.25]),
      piece('capsule', [0.02, 0.5, 0.02], [0.36, 0.76, 0.1], '#6b4a2b', [0, 0, 0.25]),
      piece('cylinder', [0.006, 1.0, 0.006], [0.3, 1.0, 0.1], '#e8e2c8'),
    ],
  },
  assassin: {
    nom: 'Assassin',
    emission: '#e5484d',
    corps: [
      ...humanoide({
        peau: '#c9a083',
        haut: '#2a2a2e',
        bas: '#1d1d21',
        bottes: '#111114',
        yeux: '#e5484d',
      }),
      piece('sphere', [0.18, 0.19, 0.18], [0, 1.66, -0.02], '#151518'),
      piece('box', [0.22, 0.09, 0.05], [0, 1.56, 0.12], '#151518'),
      piece('torus', [0.12, 0.06, 0.12], [0, 1.46, 0], '#7a1f2a', [Math.PI / 2, 0, 0]),
      piece('box', [0.08, 0.35, 0.02], [0.08, 1.25, -0.14], '#7a1f2a', [0.2, 0, 0.1]),
      ...paire(piece('box', [0.1, 0.12, 0.1], [0.3, 0.98, 0], '#151518')),
      ceinture('#3a2a2a'),
    ],
    arme: [
      ...paire(piece('box', [0.1, 0.02, 0.03], [0.31, 0.84, 0.06], '#3a3a3a', [0, 0, 0], 0.6, 0.4)),
      ...paire(
        piece(
          'cone',
          [0.025, 0.32, 0.01],
          [0.31, 0.84, 0.23],
          '#cfd3da',
          [Math.PI / 2, 0, 0],
          0.95,
          0.2,
        ),
      ),
    ],
  },
  healer: {
    nom: 'Healer',
    emission: '#fde68a',
    corps: [
      ...humanoide({ peau: '#e3c4a4', haut: '#e8e0cc', bas: '#d8cfb8', bottes: '#8a7a5a' }),
      piece('cone', [0.3, 0.72, 0.28], [0, 0.55, 0], '#e8e0cc'),
      piece('sphere', [0.155, 0.15, 0.155], [0, 1.67, -0.02], '#b07a3a'),
      ...paire(piece('box', [0.1, 0.7, 0.02], [0.09, 1.05, 0.13], '#c9a227')),
      piece('torus', [0.16, 0.04, 0.16], [0, 1.93, 0], '#fde68a', [Math.PI / 2, 0, 0]),
      piece('box', [0.04, 0.16, 0.02], [0, 1.25, 0.13], '#c9a227', [0, 0, 0], 0.8, 0.3),
      piece('box', [0.12, 0.04, 0.02], [0, 1.29, 0.13], '#c9a227', [0, 0, 0], 0.8, 0.3),
      ceinture('#c9a227'),
    ],
    arme: [piece('sphere', [0.08, 0.08, 0.08], [-0.33, 0.95, 0.12], '#fde68a')],
  },
  demon: {
    nom: 'Démon',
    emission: '#e11d48',
    corps: [
      piece('capsule', [0.26, 0.45, 0.26], [0, 1.2, 0], '#5a1414', [0.15, 0, 0]),
      piece('box', [0.44, 0.2, 0.28], [0, 0.88, 0], '#1a1a1a', [0, 0, 0], 0.6, 0.4),
      piece('sphere', [0.17, 0.17, 0.17], [0, 1.68, 0.06], '#5a1414'),
      piece('box', [0.2, 0.08, 0.14], [0, 1.57, 0.12], '#4a1010'),
      ...paire(
        piece(
          'cone',
          [0.05, 0.32, 0.05],
          [0.11, 1.84, -0.02],
          '#4a4a55',
          [-0.7, 0, -0.5],
          0.2,
          0.5,
        ),
      ),
      ...paire(piece('sphere', [0.028, 0.028, 0.028], [0.06, 1.71, 0.21], '#e11d48')),
      ...paire(
        piece('sphere', [0.14, 0.14, 0.14], [0.34, 1.46, 0], '#1a1a1a', [0, 0, 0], 0.7, 0.35),
      ),
      ...paire(
        piece('capsule', [0.075, 0.33, 0.075], [0.39, 1.16, 0.02], '#5a1414', [0, 0, -0.15]),
      ),
      ...paire(
        piece('capsule', [0.065, 0.28, 0.065], [0.44, 0.87, 0.1], '#5a1414', [-0.45, 0, -0.1]),
      ),
      ...paire(piece('sphere', [0.075, 0.075, 0.075], [0.46, 0.71, 0.19], '#4a1010')),
      ...paire(
        piece('cone', [0.018, 0.1, 0.018], [0.44, 0.62, 0.25], '#4a4a55', [2.8, 0, 0], 0.3, 0.4),
      ),
      ...paire(piece('capsule', [0.1, 0.28, 0.1], [0.13, 0.62, 0], '#5a1414', [0, 0, -0.05])),
      ...paire(piece('capsule', [0.08, 0.28, 0.08], [0.15, 0.27, 0.04], '#4a1010', [-0.15, 0, 0])),
      ...paire(piece('box', [0.14, 0.1, 0.2], [0.15, 0.05, 0.07], '#1a1a1a', [0, 0, 0], 0.4, 0.5)),
      ...paire(piece('box', [0.04, 0.55, 0.6], [0.32, 1.48, -0.32], '#3a0d0d', [0.3, -0.7, -0.4])),
      ...paire(piece('box', [0.03, 0.5, 0.45], [0.55, 1.2, -0.5], '#2b0a0a', [0.1, -0.7, -0.8])),
      piece('capsule', [0.05, 0.3, 0.05], [0, 0.86, -0.28], '#5a1414', [1.0, 0, 0]),
      piece('capsule', [0.04, 0.3, 0.04], [0, 0.64, -0.52], '#5a1414', [0.6, 0, 0]),
      piece('cone', [0.06, 0.14, 0.06], [0, 0.46, -0.62], '#e11d48', [2.6, 0, 0]),
      piece('torus', [0.07, 0.024, 0.07], [0, 1.26, 0.25], '#e11d48'),
    ],
    arme: [],
  },
}

export function heroAsset(classe: Classe, avecArme = true): Asset {
  const hero = HEROS[classe]
  return {
    nom: hero.nom,
    type: 'personnage',
    pieces: avecArme ? [...hero.corps, ...hero.arme] : hero.corps,
    point_attache: classe === 'demon' ? [0.46, 0.71, 0.22] : MAIN_ARME,
    emission: hero.emission,
  }
}
