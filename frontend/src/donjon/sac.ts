import type { Inventaire, Objet } from './types'

export const TAILLE_SAC = 40
export const COLONNES = 8
export const IDENTIFICATION = 'parchemin_identification'
export const PARCHEMIN_INCONNU = 'parchemin_inconnu'

export type Entree =
  | { cle: string; genre: 'objet'; objet: Objet }
  | { cle: string; genre: 'matiere'; matiere: string; quantite: number }

export const identifie = (o: Objet) => o.identifie !== false

export const cleMatiere = (matiere: string) => `m:${matiere}`

export function entrees(inventaire: Inventaire): Entree[] {
  return [
    ...inventaire.objets.map((objet) => ({ cle: objet.id, genre: 'objet' as const, objet })),
    ...Object.entries(inventaire.matieres)
      .filter(([, n]) => n > 0)
      .map(([matiere, quantite]) => ({
        cle: cleMatiere(matiere),
        genre: 'matiere' as const,
        matiere,
        quantite,
      })),
  ]
}

export function ranger(inventaire: Inventaire): Inventaire {
  const presentes = entrees(inventaire).map((e) => e.cle)
  const cases: Record<string, number> = {}
  const prises = new Set<number>()
  for (const [cle, c] of Object.entries(inventaire.cases ?? {})) {
    if (
      presentes.includes(cle) &&
      Number.isInteger(c) &&
      c >= 0 &&
      c < TAILLE_SAC &&
      !prises.has(c)
    ) {
      cases[cle] = c
      prises.add(c)
    }
  }
  let libre = 0
  for (const cle of presentes) {
    if (cle in cases) continue
    while (prises.has(libre)) libre++
    if (libre >= TAILLE_SAC) break
    cases[cle] = libre
    prises.add(libre)
  }
  return { ...inventaire, cases }
}

export function deplacer(inventaire: Inventaire, cle: string, c: number): Inventaire {
  const cases = { ...ranger(inventaire).cases }
  const occupant = Object.keys(cases).find((k) => cases[k] === c)
  const origine = cases[cle]
  cases[cle] = c
  if (occupant && occupant !== cle) {
    if (origine === undefined) delete cases[occupant]
    else cases[occupant] = origine
  }
  return { ...inventaire, cases }
}

export function grille(inventaire: Inventaire) {
  const range = ranger(inventaire)
  const parCase: (Entree | null)[] = Array.from({ length: TAILLE_SAC }, () => null)
  const enTrop: Entree[] = []
  for (const e of entrees(range)) {
    const c = range.cases?.[e.cle]
    if (c === undefined) enTrop.push(e)
    else parCase[c] = e
  }
  return { parCase, enTrop }
}

export function peutEquiper(o: Objet) {
  return o.type !== 'potion' && identifie(o)
}
