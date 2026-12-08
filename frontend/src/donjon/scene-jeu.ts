import * as THREE from 'three'

import type { Palette } from './types'

const DEG = Math.PI / 180

export const CAMERA_JEU = { fov: 55, tangage: 55 * DEG, distance: 10, hauteurPivot: 1.6 }

export const PALETTES_TEST: Record<string, Palette> = {
  'Crypte des cendres': {
    principale: '#b8552e',
    secondaire: '#6e6459',
    accent: '#e8a13c',
    sol: '#1a1512',
    murs: '#2b231d',
  },
  'Glacier des pendus': {
    principale: '#8fdce8',
    secondaire: '#3f6d7a',
    accent: '#b3223b',
    sol: '#0b1418',
    murs: '#16262e',
  },
}

export function fondJeu(palette: Palette) {
  return new THREE.Color(palette.sol).multiplyScalar(0.35)
}

export function brouillardJeu(fond: THREE.Color) {
  return new THREE.Fog(fond, 10, 34)
}

export function lumieresJeu() {
  const ambiante = new THREE.AmbientLight(0xffffff, 0.35)
  const lune = new THREE.DirectionalLight(0x9fb4ff, 0.4)
  lune.position.set(10, 30, 6)
  return [ambiante, lune]
}

export function creerTorche() {
  return new THREE.PointLight(0xffc27a, 1.25, 16)
}

export function placerTorche(torche: THREE.Light, x: number, z: number) {
  torche.position.set(x, 3, z + 1)
}

export function placerCameraJeu(
  camera: THREE.PerspectiveCamera,
  x: number,
  z: number,
  lacet: number,
  distance = CAMERA_JEU.distance,
) {
  const pivot = new THREE.Vector3(x, CAMERA_JEU.hauteurPivot, z)
  const cp = Math.cos(CAMERA_JEU.tangage)
  const direction = new THREE.Vector3(
    Math.sin(lacet) * cp,
    Math.sin(CAMERA_JEU.tangage),
    Math.cos(lacet) * cp,
  ).normalize()
  camera.position.copy(pivot).addScaledVector(direction, distance)
  camera.lookAt(pivot)
}
