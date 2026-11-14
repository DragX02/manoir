export type Declaration =
  | { type: 'porte_sure'; porte: number }
  | { type: 'porte_mort'; porte: number }
  | { type: 'ment'; gardien: number }
  | { type: 'sincere'; gardien: number }
  | { type: 'un_menteur' }

export function texteDeclaration(d: Declaration, noms: string[], portes: string[]) {
  if (d.type === 'porte_sure') return `« La porte ${portes[d.porte]} mène dehors. »`
  if (d.type === 'porte_mort') return `« La porte ${portes[d.porte]} mène à la mort. »`
  if (d.type === 'ment') return `« ${noms[d.gardien] ?? 'L’autre'} ment. »`
  if (d.type === 'sincere') return `« ${noms[d.gardien] ?? 'L’autre'} dit la vérité. »`
  return '« Au moins l’un de nous ment. »'
}

export const N = 1
export const E = 2
export const S = 4
export const O = 8
export const DIRECTIONS: [number, number, number][] = [
  [N, 0, -1],
  [E, 1, 0],
  [S, 0, 1],
  [O, -1, 0],
]
export const OPPOSE: Record<number, number> = { [N]: S, [S]: N, [E]: O, [O]: E }
const FORMES: Record<string, number> = { droit: N | S, coude: N | E, te: N | E | S }

export function ouvertures(forme: string, rotation: number) {
  let masque = FORMES[forme] ?? 0
  for (let i = 0; i < ((rotation % 4) + 4) % 4; i++) masque = ((masque << 1) | (masque >> 3)) & 15
  return masque
}

export function cellulesReliees(
  largeur: number,
  hauteur: number,
  source: number,
  pieces: { type: string }[],
  rotations: number[],
) {
  const reliees = new Set<number>()
  const depart = source * largeur
  if (!(ouvertures(pieces[depart]!.type, rotations[depart]!) & O)) return reliees
  const file = [depart]
  reliees.add(depart)
  while (file.length) {
    const i = file.shift()!
    const x = i % largeur
    const y = Math.floor(i / largeur)
    const o = ouvertures(pieces[i]!.type, rotations[i]!)
    for (const [d, dx, dy] of DIRECTIONS) {
      const vx = x + dx
      const vy = y + dy
      const v = vx + vy * largeur
      if (!(o & d) || vx < 0 || vy < 0 || vx >= largeur || vy >= hauteur || reliees.has(v)) continue
      if (ouvertures(pieces[v]!.type, rotations[v]!) & OPPOSE[d]!) {
        reliees.add(v)
        file.push(v)
      }
    }
  }
  return reliees
}

export function tracerRayon(
  largeur: number,
  hauteur: number,
  ligne: number,
  miroirs: { x: number; y: number }[],
  sens: string[],
  cible: { x: number; y: number },
) {
  const table = new Map(miroirs.map((m, i) => [`${m.x},${m.y}`, sens[i]]))
  let x = -1
  let y = ligne
  let dx = 1
  let dy = 0
  const parcours: { x: number; y: number }[] = [{ x: -1, y: ligne }]
  const vus = new Set<string>()
  for (;;) {
    x += dx
    y += dy
    if (x < 0 || y < 0 || x >= largeur || y >= hauteur) {
      parcours.push({ x, y })
      return { touche: false, parcours }
    }
    parcours.push({ x, y })
    if (x === cible.x && y === cible.y) return { touche: true, parcours }
    const cle = `${x},${y},${dx},${dy}`
    if (vus.has(cle)) return { touche: false, parcours }
    vus.add(cle)
    const s = table.get(`${x},${y}`)
    if (s === '/') [dx, dy] = [-dy, -dx]
    else if (s === '\\') [dx, dy] = [dy, dx]
  }
}
