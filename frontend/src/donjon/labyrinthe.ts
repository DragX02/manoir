import type { Carte, Salle } from './types'

export const BLOC = 2.4

export type Labyrinthe = {
  taille: number
  blocs: boolean[][]
  distances: Map<string, number>
  culsDeSac: { x: number; y: number }[]
  salles: Salle[]
}

export const versMonde = (cx: number, cy: number) => ({
  x: (2 * cx + 1) * BLOC,
  z: (2 * cy + 1) * BLOC,
})

export const versCellule = (x: number, z: number) => ({
  x: Math.round((x / BLOC - 1) / 2),
  y: Math.round((z / BLOC - 1) / 2),
})

export function construireLabyrinthe(carte: Carte): Labyrinthe {
  const largeur = carte.largeur
  const hauteur = carte.hauteur
  const taille = Math.max(largeur, hauteur) * 2 + 1
  const blocs = Array.from({ length: taille }, () => Array<boolean>(taille).fill(false))
  const ouvrir = (x: number, y: number) => {
    const ligne = blocs[y]
    if (ligne && x > 0 && y > 0 && x < taille - 1 && y < taille - 1) ligne[x] = true
  }
  for (const rangee of carte.cellules) {
    for (const cellule of rangee) {
      const bx = 2 * cellule.x + 1
      const by = 2 * cellule.y + 1
      ouvrir(bx, by)
      if (!cellule.murs.e) ouvrir(bx + 1, by)
      if (!cellule.murs.s) ouvrir(bx, by + 1)
      if (!cellule.murs.o) ouvrir(bx - 1, by)
      if (!cellule.murs.n) ouvrir(bx, by - 1)
    }
  }
  const distances = new Map<string, number>([['0,0', 0]])
  const file: [number, number][] = [[0, 0]]
  const pas: [number, number, 'e' | 'o' | 's' | 'n'][] = [
    [1, 0, 'e'],
    [-1, 0, 'o'],
    [0, 1, 's'],
    [0, -1, 'n'],
  ]
  while (file.length) {
    const [x, y] = file.shift()!
    const cellule = carte.cellules[y]?.[x]
    if (!cellule) continue
    for (const [dx, dy, mur] of pas) {
      if (cellule.murs[mur]) continue
      const cle = `${x + dx},${y + dy}`
      if (!distances.has(cle)) {
        distances.set(cle, (distances.get(`${x},${y}`) ?? 0) + 1)
        file.push([x + dx, y + dy])
      }
    }
  }
  const occupees = new Set(carte.salles.map((s) => `${s.x},${s.y}`))
  const culsDeSac = carte.cellules
    .flat()
    .filter(
      (c) => Object.values(c.murs).filter(Boolean).length === 3 && !occupees.has(`${c.x},${c.y}`),
    )
    .map((c) => ({ x: c.x, y: c.y }))
  return { taille, blocs, distances, culsDeSac, salles: carte.salles }
}

export function entreeDe(carte: Carte, salle: Salle) {
  const murs = carte.cellules[salle.y]?.[salle.x]?.murs
  const centre = versMonde(salle.x, salle.y)
  const sorties: [keyof NonNullable<typeof murs>, number, number][] = [
    ['n', 0, -1],
    ['s', 0, 1],
    ['e', 1, 0],
    ['o', -1, 0],
  ]
  const sortie = sorties.find(([mur]) => murs && !murs[mur])
  if (!sortie) return centre
  return { x: centre.x + sortie[1] * BLOC, z: centre.z + sortie[2] * BLOC }
}

export function bloque(lab: Labyrinthe, x: number, z: number, rayon: number) {
  for (const [ox, oz] of [
    [-rayon, -rayon],
    [rayon, -rayon],
    [-rayon, rayon],
    [rayon, rayon],
  ] as const) {
    const bx = Math.round((x + ox) / BLOC)
    const bz = Math.round((z + oz) / BLOC)
    if (!lab.blocs[bz]?.[bx]) return true
  }
  return false
}
