import * as THREE from 'three'

import type { Asset, Piece, Vec3 } from './types'

const FORMES = new Set(['box', 'sphere', 'cylinder', 'cone', 'torus', 'capsule'])
const couleurValide = (c: unknown): c is string =>
  typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
const borne = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function nombres(valeur: unknown, defaut: Vec3, min: number, max: number): Vec3 {
  if (!Array.isArray(valeur) || valeur.length !== 3) return defaut
  return valeur.map((v, i) =>
    Number.isFinite(Number(v)) ? borne(Number(v), min, max) : defaut[i]!,
  ) as Vec3
}

function geometrie(piece: Piece) {
  const [a, b, c] = piece.taille
  if (piece.forme === 'box') return new THREE.BoxGeometry(a, b, c)
  if (piece.forme === 'sphere') return new THREE.SphereGeometry(1, 16, 12).scale(a, b, c)
  if (piece.forme === 'cylinder') return new THREE.CylinderGeometry(1, 1, 1, 14).scale(a, b, c)
  if (piece.forme === 'cone') return new THREE.ConeGeometry(1, 1, 14).scale(a, b, c)
  if (piece.forme === 'torus') return new THREE.TorusGeometry(a, Math.max(0.01, b / 2), 8, 24)
  return new THREE.CapsuleGeometry(a, b, 4, 12)
}

export type ModeleConstruit = { racine: THREE.Group; attache: THREE.Object3D; hauteur: number }

export function construireAsset(
  asset: Asset | null | undefined,
  hauteurVisee: number,
): ModeleConstruit | null {
  const pieces = (asset?.pieces ?? []).filter((p) => p && FORMES.has(p.forme)).slice(0, 40)
  if (!pieces.length) return null
  const racine = new THREE.Group()
  const interieur = new THREE.Group()
  interieur.rotation.y = Math.PI
  racine.add(interieur)
  const emission = couleurValide(asset?.emission) ? asset!.emission!.toLowerCase() : null
  for (const brute of pieces) {
    const piece: Piece = {
      forme: brute.forme,
      taille: nombres(brute.taille, [0.3, 0.3, 0.3], 0.01, 4),
      position: nombres(brute.position, [0, 0, 0], -4, 4),
      rotation: nombres(brute.rotation, [0, 0, 0], -7, 7),
      couleur: couleurValide(brute.couleur) ? brute.couleur.toLowerCase() : '#888888',
      metal: borne(Number(brute.metal ?? 0), 0, 1),
      rugosite: borne(Number(brute.rugosite ?? 0.7), 0, 1),
    }
    const brille = emission !== null && piece.couleur === emission
    const matiere = new THREE.MeshStandardMaterial({
      color: piece.couleur,
      metalness: piece.metal,
      roughness: piece.rugosite,
      emissive: brille ? piece.couleur : '#000000',
      emissiveIntensity: brille ? 1.3 : 0,
    })
    const maillage = new THREE.Mesh(geometrie(piece), matiere)
    maillage.position.set(...piece.position)
    maillage.rotation.set(...(piece.rotation as Vec3))
    interieur.add(maillage)
  }
  const boite = new THREE.Box3().setFromObject(interieur)
  const taille = boite.getSize(new THREE.Vector3())
  const echelle = hauteurVisee / (taille.y || 1)
  interieur.scale.setScalar(echelle)
  interieur.position.set(
    -((boite.min.x + boite.max.x) / 2) * echelle,
    -boite.min.y * echelle,
    -((boite.min.z + boite.max.z) / 2) * echelle,
  )
  const attache = new THREE.Object3D()
  const point = nombres(asset?.point_attache, [0.35, 0.9, 0.1], -4, 4)
  attache.position.set(...point)
  interieur.add(attache)
  return { racine, attache, hauteur: hauteurVisee }
}

export function liberer(objet: THREE.Object3D) {
  objet.traverse((enfant) => {
    if (enfant instanceof THREE.Mesh) {
      enfant.geometry.dispose()
      const matieres = Array.isArray(enfant.material) ? enfant.material : [enfant.material]
      for (const m of matieres) if (m !== MATIERE_ARME) m.dispose()
    }
  })
}

export const MATIERE_ARME = new THREE.MeshStandardMaterial({
  color: 0xcfd3da,
  metalness: 0.9,
  roughness: 0.25,
  emissive: 0x000000,
})

const BOIS = new THREE.MeshStandardMaterial({ color: 0x6b4a2b })

export function armeParDefaut(classe: string) {
  const groupe = new THREE.Group()
  const piece = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: Vec3,
    rot: Vec3 = [0, 0, 0],
  ) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(...pos)
    m.rotation.set(...rot)
    groupe.add(m)
    return m
  }
  let lueur: Vec3 = [0, 0, -0.7]
  if (classe === 'mage') {
    piece(
      new THREE.CylinderGeometry(0.035, 0.045, 1.7, 8),
      BOIS,
      [0, 0, -0.45],
      [Math.PI / 2, 0, 0],
    )
    piece(new THREE.SphereGeometry(0.14, 16, 12), MATIERE_ARME, [0, 0, -1.32])
    lueur = [0, 0, -1.32]
  } else if (classe === 'rodeur') {
    piece(
      new THREE.TorusGeometry(0.55, 0.03, 6, 20, Math.PI),
      MATIERE_ARME,
      [0, 0, -0.15],
      [0, Math.PI / 2, 0],
    )
    piece(new THREE.BoxGeometry(0.012, 1.1, 0.012), BOIS, [0, 0, -0.15])
    lueur = [0, 0.3, -0.15]
  } else if (classe === 'assassin') {
    piece(new THREE.BoxGeometry(0.06, 0.06, 0.6), MATIERE_ARME, [0, 0, -0.3])
    piece(new THREE.BoxGeometry(0.06, 0.06, 0.6), MATIERE_ARME, [-0.9, 0, -0.3])
    lueur = [-0.45, 0, -0.4]
  } else if (classe === 'healer') {
    piece(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), BOIS, [0, 0, -0.35], [Math.PI / 2, 0, 0])
    piece(new THREE.IcosahedronGeometry(0.17), MATIERE_ARME, [0, 0, -0.85])
    lueur = [0, 0, -0.85]
  } else if (classe === 'demon') {
    piece(new THREE.CylinderGeometry(0.035, 0.04, 1.6, 8), BOIS, [0, 0, -0.5], [Math.PI / 2, 0, 0])
    const lame = piece(
      new THREE.TorusGeometry(0.38, 0.035, 6, 20, Math.PI * 0.85),
      MATIERE_ARME,
      [0.32, 0, -1.25],
      [Math.PI / 2, 0, 0],
    )
    lame.rotation.z = Math.PI * 0.55
    lueur = [0.3, 0, -1.2]
  } else {
    piece(new THREE.BoxGeometry(0.09, 0.09, 1.25), MATIERE_ARME, [0, 0, -0.62])
    piece(new THREE.BoxGeometry(0.35, 0.08, 0.08), BOIS, [0, 0, 0])
  }
  return { groupe, lueur }
}

export function heroParDefaut(corps: number, cape: number) {
  const groupe = new THREE.Group()
  const tronc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.4, 1.1, 12),
    new THREE.MeshStandardMaterial({ color: corps, metalness: 0.5, roughness: 0.45 }),
  )
  tronc.position.y = 0.55
  const tete = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xd9c2a5 }),
  )
  tete.position.y = 1.3
  const manteau = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.9, 0.06),
    new THREE.MeshStandardMaterial({ color: cape }),
  )
  manteau.position.set(0, 0.75, 0.36)
  groupe.add(tronc, tete, manteau)
  const attache = new THREE.Object3D()
  attache.position.set(0.45, 0.8, 0)
  groupe.add(attache)
  return { racine: groupe, attache, hauteur: 1.55 }
}

export function monstreParDefaut(type: 'monstre' | 'sous_boss' | 'boss') {
  let geo: THREE.BufferGeometry
  let couleur: number
  let lueur: number
  let hauteur: number
  if (type === 'monstre') {
    geo = new THREE.ConeGeometry(0.45, 1.1, 6)
    couleur = 0x7a1f1f
    lueur = 0x220000
    hauteur = 1.1
  } else if (type === 'sous_boss') {
    geo = new THREE.OctahedronGeometry(0.85)
    couleur = 0x6d3fa8
    lueur = 0x1d0a33
    hauteur = 1.9
  } else {
    geo = new THREE.DodecahedronGeometry(1.2)
    couleur = 0x9b1c1c
    lueur = 0x330404
    hauteur = 2.6
  }
  const groupe = new THREE.Group()
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: couleur, emissive: lueur, roughness: 0.6 }),
  )
  m.position.y = hauteur / 2 + (type === 'monstre' ? 0 : 0.3)
  groupe.add(m)
  return { groupe, hauteur }
}
