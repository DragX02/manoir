import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import {
  HAUTEUR_HERO,
  HEROS,
  OS,
  PARENT,
  main,
  positionsOs,
  type DefinitionHero,
  type Matiere,
  type Os,
  type PieceHero,
} from './heros'
import type { Classe } from './regles'
import type { Vec3 } from './types'

export type Etat = 'repos' | 'marche'
export type Geste = 'attaque' | 'touche' | 'selectionne'
export type NomClip = Etat | Geste

export const CLIPS: NomClip[] = ['repos', 'marche', 'attaque', 'touche', 'selectionne']

export const MATIERES: Record<Matiere, THREE.Material> = {
  mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.75 }),
  lueur: new THREE.MeshBasicMaterial({ vertexColors: true }),
}

export function hasard(graine: number) {
  let a = graine >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Variation = { teinte: number; clarte: number; variante: number }

export function variationPour(graine: number | undefined, nbVariantes: number): Variation {
  if (graine === undefined) return { teinte: 0, clarte: 0, variante: 0 }
  const tirer = hasard(graine * 2654435761)
  return {
    teinte: (tirer() - 0.5) * 0.08,
    clarte: (tirer() - 0.5) * 0.1,
    variante: Math.floor(tirer() * nbVariantes),
  }
}

export function piecesDuHero(
  definition: DefinitionHero,
  options: { graine?: number; arme?: boolean } = {},
) {
  const variation = variationPour(options.graine, definition.variantes.length)
  const pieces = [
    ...definition.corps,
    ...(definition.variantes[variation.variante] ?? []),
    ...(options.arme === false ? [] : definition.arme),
  ]
  return { pieces, variation }
}

function geometrie(piece: PieceHero) {
  const [a, b, c] = piece.taille
  if (piece.forme === 'box') return new THREE.BoxGeometry(a, b, c)
  if (piece.forme === 'sphere') return new THREE.SphereGeometry(1, 14, 10).scale(a, b, c)
  if (piece.forme === 'cylinder') return new THREE.CylinderGeometry(1, 1, 1, 12).scale(a, b, c)
  if (piece.forme === 'cone') return new THREE.ConeGeometry(1, 1, 12).scale(a, b, c)
  if (piece.forme === 'torus') return new THREE.TorusGeometry(a, Math.max(0.008, b / 2), 8, 24)
  return new THREE.CapsuleGeometry(a, b, 4, 10)
}

function couleurDe(piece: PieceHero, variation: Variation) {
  const couleur = new THREE.Color(piece.couleur)
  if (piece.tissu && (variation.teinte || variation.clarte)) {
    const hsl = { h: 0, s: 0, l: 0 }
    couleur.getHSL(hsl)
    couleur.setHSL(
      (hsl.h + variation.teinte + 1) % 1,
      hsl.s,
      Math.min(0.9, Math.max(0.08, hsl.l + variation.clarte)),
    )
  }
  return couleur
}

function preparer(piece: PieceHero, indexOs: number, variation: Variation) {
  const geo = geometrie(piece)
  const matrice = new THREE.Matrix4().compose(
    new THREE.Vector3(...piece.position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...(piece.rotation ?? [0, 0, 0]))),
    new THREE.Vector3(1, 1, 1),
  )
  geo.applyMatrix4(matrice)
  geo.deleteAttribute('uv')
  const n = geo.getAttribute('position').count
  const couleur = couleurDe(piece, variation)
  const couleurs = new Float32Array(n * 3)
  const index = new Uint16Array(n * 4)
  const poids = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    couleurs.set([couleur.r, couleur.g, couleur.b], i * 3)
    index[i * 4] = indexOs
    poids[i * 4] = 1
  }
  geo.setAttribute('color', new THREE.BufferAttribute(couleurs, 3))
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(index, 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(poids, 4))
  return geo
}

const q = (x: number, y: number, z: number) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)).toArray() as number[]

function rot(os: Os, temps: number[], angles: Vec3[]) {
  return new THREE.QuaternionKeyframeTrack(
    `${os}.quaternion`,
    temps,
    angles.flatMap((a) => q(...a)),
  )
}

function deplacement(temps: number[], decalages: Vec3[]) {
  const [x, y, z] = positionsOs(0).racine
  return new THREE.VectorKeyframeTrack(
    'racine.position',
    temps,
    decalages.flatMap(([dx, dy, dz]) => [x + dx, y + dy, z + dz]),
  )
}

const miroir = (angles: Vec3[]): Vec3[] => angles.map(([x, y, z]) => [x, -y, -z])

export function creerClips(): Record<NomClip, THREE.AnimationClip> {
  const t3 = [0, 1.2, 2.4]
  const brasRepos: Vec3[] = [
    [0, 0, 0.08],
    [0.04, 0, 0.12],
    [0, 0, 0.08],
  ]
  const repos = new THREE.AnimationClip('repos', 2.4, [
    rot('torse', t3, [
      [0, 0, 0],
      [0.03, 0, 0],
      [0, 0, 0],
    ]),
    rot('tete', t3, [
      [0, -0.05, 0],
      [0, 0.08, 0],
      [0, -0.05, 0],
    ]),
    rot('epaule_d', t3, brasRepos),
    rot('epaule_g', t3, miroir(brasRepos)),
    rot(
      'coude_d',
      [0, 2.4],
      [
        [-0.12, 0, 0],
        [-0.12, 0, 0],
      ],
    ),
    rot(
      'coude_g',
      [0, 2.4],
      [
        [-0.12, 0, 0],
        [-0.12, 0, 0],
      ],
    ),
    rot('cape', t3, [
      [0.05, 0, 0],
      [0.1, 0, 0],
      [0.05, 0, 0],
    ]),
    rot('queue', t3, [
      [0, -0.25, 0],
      [0, 0.25, 0],
      [0, -0.25, 0],
    ]),
    rot('aile_d', t3, [
      [0, 0, 0],
      [0, -0.18, 0],
      [0, 0, 0],
    ]),
    rot('aile_g', t3, [
      [0, 0, 0],
      [0, 0.18, 0],
      [0, 0, 0],
    ]),
    deplacement(t3, [
      [0, 0, 0],
      [0, -0.006, 0],
      [0, 0, 0],
    ]),
  ])

  const tm = [0, 0.36, 0.72]
  const t5 = [0, 0.18, 0.36, 0.54, 0.72]
  const brasMarche: Vec3[] = [
    [0.45, 0, 0.08],
    [-0.45, 0, 0.08],
    [0.45, 0, 0.08],
  ]
  const marche = new THREE.AnimationClip('marche', 0.72, [
    rot('hanche_d', tm, [
      [-0.55, 0, 0],
      [0.55, 0, 0],
      [-0.55, 0, 0],
    ]),
    rot('hanche_g', tm, [
      [0.55, 0, 0],
      [-0.55, 0, 0],
      [0.55, 0, 0],
    ]),
    rot(
      'genou_d',
      [0, 0.36, 0.54, 0.72],
      [
        [0.1, 0, 0],
        [0.15, 0, 0],
        [0.85, 0, 0],
        [0.1, 0, 0],
      ],
    ),
    rot(
      'genou_g',
      [0, 0.18, 0.36, 0.72],
      [
        [0.15, 0, 0],
        [0.85, 0, 0],
        [0.1, 0, 0],
        [0.15, 0, 0],
      ],
    ),
    rot('epaule_d', tm, brasMarche),
    rot('epaule_g', tm, miroir(brasMarche.map(([x, y, z]) => [-x, y, z] as Vec3))),
    rot(
      'coude_d',
      [0, 0.72],
      [
        [-0.35, 0, 0],
        [-0.35, 0, 0],
      ],
    ),
    rot(
      'coude_g',
      [0, 0.72],
      [
        [-0.35, 0, 0],
        [-0.35, 0, 0],
      ],
    ),
    rot('torse', tm, [
      [0.08, 0.1, 0],
      [0.08, -0.1, 0],
      [0.08, 0.1, 0],
    ]),
    rot('cape', t5, [
      [0.25, 0, 0],
      [0.38, 0, 0],
      [0.25, 0, 0],
      [0.38, 0, 0],
      [0.25, 0, 0],
    ]),
    rot('queue', tm, [
      [0.2, -0.3, 0],
      [0.2, 0.3, 0],
      [0.2, -0.3, 0],
    ]),
    rot('aile_d', tm, [
      [0, -0.1, 0],
      [0, 0, 0],
      [0, -0.1, 0],
    ]),
    rot('aile_g', tm, [
      [0, 0.1, 0],
      [0, 0, 0],
      [0, 0.1, 0],
    ]),
    deplacement(t5, [
      [0, -0.02, 0],
      [0, 0.02, 0],
      [0, -0.02, 0],
      [0, 0.02, 0],
      [0, -0.02, 0],
    ]),
  ])

  const ta = [0, 0.14, 0.24, 0.3, 0.45]
  const attaque = new THREE.AnimationClip('attaque', 0.45, [
    rot('epaule_d', ta, [
      [0, 0, 0.08],
      [0.7, 0, 0.25],
      [-1.55, 0, 0.05],
      [-1.25, 0, 0.08],
      [0, 0, 0.08],
    ]),
    rot('coude_d', ta, [
      [0, 0, 0],
      [-0.5, 0, 0],
      [0, 0, 0],
      [-0.1, 0, 0],
      [0, 0, 0],
    ]),
    rot('torse', ta, [
      [0, 0, 0],
      [-0.1, -0.35, 0],
      [0.2, 0.25, 0],
      [0.15, 0.15, 0],
      [0, 0, 0],
    ]),
    rot('cape', ta, [
      [0.05, 0, 0],
      [0.05, 0, 0],
      [0.35, 0, 0],
      [0.25, 0, 0],
      [0.05, 0, 0],
    ]),
    deplacement(ta, [
      [0, 0, 0],
      [0, 0, -0.03],
      [0, -0.02, 0.07],
      [0, -0.01, 0.05],
      [0, 0, 0],
    ]),
  ])

  const tt = [0, 0.06, 0.2, 0.32]
  const brasTouche: Vec3[] = [
    [0, 0, 0.08],
    [0, 0, 0.5],
    [0, 0, 0.15],
    [0, 0, 0.08],
  ]
  const touche = new THREE.AnimationClip('touche', 0.32, [
    rot('torse', tt, [
      [0, 0, 0],
      [-0.35, 0, 0],
      [0.08, 0, 0],
      [0, 0, 0],
    ]),
    rot('tete', tt, [
      [0, 0, 0],
      [-0.3, 0, 0],
      [0.1, 0, 0],
      [0, 0, 0],
    ]),
    rot('epaule_d', tt, brasTouche),
    rot('epaule_g', tt, miroir(brasTouche)),
    deplacement(tt, [
      [0, 0, 0],
      [0, 0, -0.07],
      [0, 0, -0.02],
      [0, 0, 0],
    ]),
  ])

  const ts = [0, 0.15, 0.42, 0.66, 0.9]
  const jambes: Vec3[] = [
    [0, 0, 0],
    [-0.6, 0, 0],
    [-0.1, 0, 0],
    [-0.5, 0, 0],
    [0, 0, 0],
  ]
  const genoux: Vec3[] = [
    [0, 0, 0],
    [0.9, 0, 0],
    [0.1, 0, 0],
    [0.7, 0, 0],
    [0, 0, 0],
  ]
  const ailes: Vec3[] = [
    [0, 0, 0],
    [0, 0.2, 0],
    [0, -0.6, 0],
    [0, -0.3, 0],
    [0, 0, 0],
  ]
  const selectionne = new THREE.AnimationClip('selectionne', 0.9, [
    deplacement(ts, [
      [0, 0, 0],
      [0, -0.08, 0],
      [0, 0.27, 0],
      [0, -0.04, 0],
      [0, 0, 0],
    ]),
    rot('hanche_d', ts, jambes),
    rot('hanche_g', ts, jambes),
    rot('genou_d', ts, genoux),
    rot('genou_g', ts, genoux),
    rot('epaule_d', ts, [
      [0, 0, 0.08],
      [0.4, 0, 0.1],
      [-1.7, 0, 0.35],
      [-1.45, 0, 0.3],
      [0, 0, 0.08],
    ]),
    rot('epaule_g', ts, [
      [0, 0, -0.08],
      [0.3, 0, -0.1],
      [-0.4, 0, -0.5],
      [-0.2, 0, -0.3],
      [0, 0, -0.08],
    ]),
    rot('coude_d', ts, [
      [0, 0, 0],
      [-0.3, 0, 0],
      [-0.1, 0, 0],
      [-0.2, 0, 0],
      [0, 0, 0],
    ]),
    rot('torse', ts, [
      [0, 0, 0],
      [0.25, 0, 0],
      [-0.15, 0, 0],
      [0.15, 0, 0],
      [0, 0, 0],
    ]),
    rot('aile_d', ts, ailes),
    rot('aile_g', ts, miroir(ailes)),
    rot('cape', ts, [
      [0.05, 0, 0],
      [0.1, 0, 0],
      [0.6, 0, 0],
      [0.2, 0, 0],
      [0.05, 0, 0],
    ]),
  ])

  return { repos, marche, attaque, touche, selectionne }
}

export class Animateur {
  readonly mixer: THREE.AnimationMixer
  readonly actions: Record<NomClip, THREE.AnimationAction>
  private poidsMarche = 0
  private poidsGeste = 0
  private marche = false
  private geste: { nom: Geste; fin: () => void } | null = null
  private fige = false

  constructor(racine: THREE.Object3D, clips: Record<NomClip, THREE.AnimationClip>) {
    this.mixer = new THREE.AnimationMixer(racine)
    this.actions = Object.fromEntries(
      CLIPS.map((nom) => [nom, this.mixer.clipAction(clips[nom])]),
    ) as Record<NomClip, THREE.AnimationAction>
    for (const nom of ['attaque', 'touche', 'selectionne'] as Geste[]) {
      this.actions[nom].setLoop(THREE.LoopOnce, 1)
      this.actions[nom].clampWhenFinished = true
    }
    this.actions.repos.play()
    this.actions.marche.play()
    this.mixer.addEventListener('finished', (e) => {
      if (this.geste && e.action === this.actions[this.geste.nom]) this.terminerGeste()
    })
    this.majPoids()
  }

  marcher(oui: boolean) {
    this.marche = oui
  }

  declencher(nom: Geste): Promise<void> {
    this.terminerGeste()
    this.fige = false
    return new Promise((fin) => {
      this.geste = { nom, fin }
      this.actions[nom].reset().play()
    })
  }

  passer() {
    this.terminerGeste()
    this.poidsGeste = 0
    this.majPoids()
  }

  get enCours() {
    return this.geste !== null
  }

  poser(nom: NomClip, temps: number) {
    this.terminerGeste()
    this.fige = true
    for (const action of Object.values(this.actions)) {
      action.play()
      action.paused = true
      action.setEffectiveWeight(0)
    }
    const action = this.actions[nom]
    action.time = Math.min(temps, action.getClip().duration)
    action.setEffectiveWeight(1)
    this.mixer.update(0)
  }

  maj(dt: number) {
    if (this.fige) return
    const vers = (actuel: number, cible: number, vitesse: number) =>
      actuel + (cible - actuel) * Math.min(1, dt * vitesse)
    this.poidsMarche = vers(this.poidsMarche, this.marche ? 1 : 0, 10)
    this.poidsGeste = this.geste ? vers(this.poidsGeste, 1, 30) : vers(this.poidsGeste, 0, 12)
    this.majPoids()
    this.mixer.update(dt)
  }

  private majPoids() {
    const base = 1 - this.poidsGeste
    this.actions.repos.setEffectiveWeight((1 - this.poidsMarche) * base)
    this.actions.marche.setEffectiveWeight(this.poidsMarche * base)
    for (const nom of ['attaque', 'touche', 'selectionne'] as Geste[]) {
      const actif = this.geste?.nom === nom
      this.actions[nom].setEffectiveWeight(actif ? this.poidsGeste : 0)
    }
  }

  private terminerGeste() {
    if (!this.geste) return
    const { fin } = this.geste
    this.geste = null
    fin()
  }
}

export type HeroConstruit = {
  racine: THREE.Group
  interieur: THREE.Group
  attache: THREE.Object3D
  hauteur: number
  os: Record<Os, THREE.Bone>
  maillages: THREE.SkinnedMesh[]
  animateur: Animateur
  definition: DefinitionHero
  variation: Variation
}

export function construireHero(
  classe: Classe,
  options: { graine?: number; arme?: boolean } = {},
): HeroConstruit {
  const definition = HEROS[classe]()
  const { pieces, variation } = piecesDuHero(definition, options)
  const positions = positionsOs(definition.epaules)
  const os = Object.fromEntries(
    OS.map((nom) => {
      const bone = new THREE.Bone()
      bone.name = nom
      return [nom, bone]
    }),
  ) as Record<Os, THREE.Bone>
  for (const nom of OS) {
    const parent = PARENT[nom]
    const [x, y, z] = positions[nom]
    if (parent) {
      const [px, py, pz] = positions[parent]
      os[nom].position.set(x - px, y - py, z - pz)
      os[parent].add(os[nom])
    } else os[nom].position.set(x, y, z)
  }

  const interieur = new THREE.Group()
  interieur.add(os.racine)
  interieur.updateMatrixWorld(true)
  const squelette = new THREE.Skeleton(OS.map((nom) => os[nom]))

  const parMatiere = new Map<Matiere, THREE.BufferGeometry[]>()
  for (const piece of pieces) {
    const matiere = piece.matiere ?? 'mat'
    const liste = parMatiere.get(matiere) ?? []
    liste.push(preparer(piece, OS.indexOf(piece.os), variation))
    parMatiere.set(matiere, liste)
  }

  const maillages: THREE.SkinnedMesh[] = []
  for (const [matiere, geos] of parMatiere) {
    const fusion = mergeGeometries(geos)
    for (const g of geos) g.dispose()
    if (!fusion) continue
    const maillage = new THREE.SkinnedMesh(fusion, MATIERES[matiere])
    maillage.name = `hero-${matiere}`
    maillage.frustumCulled = false
    interieur.add(maillage)
    maillage.bind(squelette)
    maillages.push(maillage)
  }

  const attache = new THREE.Object3D()
  const [mx, my, mz] = main(definition.epaules)
  const [cx, cy, cz] = positions.coude_d
  attache.position.set(mx - cx, my - cy, mz - cz)
  os.coude_d.add(attache)

  const racine = new THREE.Group()
  interieur.rotation.y = Math.PI
  racine.add(interieur)
  const animateur = new Animateur(interieur, creerClips())
  return {
    racine,
    interieur,
    attache,
    hauteur: HAUTEUR_HERO,
    os,
    maillages,
    animateur,
    definition,
    variation,
  }
}

export function libererHero(hero: HeroConstruit) {
  hero.animateur.mixer.stopAllAction()
  for (const m of hero.maillages) m.geometry.dispose()
  hero.racine.removeFromParent()
}
