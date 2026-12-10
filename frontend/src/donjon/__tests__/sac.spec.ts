import { describe, expect, it } from 'vitest'

import { deplacer, entrees, grille, ranger, TAILLE_SAC } from '../sac'
import type { Inventaire, Objet } from '../types'

const objet = (id: string, o: Partial<Objet> = {}): Objet => ({
  id,
  type: 'arme',
  niveau: 1,
  rarete: 'commun',
  enchant: 0,
  nom: id,
  description: '',
  aura: null,
  stats: {},
  ...o,
})

const sac = (n: number, cases?: Record<string, number>): Inventaire => ({
  objets: Array.from({ length: n }, (_, i) => objet(`o${i}`)),
  matieres: {},
  cases,
})

describe('sac', () => {
  it('range objets puis matières dans les premières cases libres', () => {
    const r = ranger({ objets: [objet('a')], matieres: { encre_de_sang: 2 }, cases: { a: 5 } })
    expect(r.cases).toEqual({ a: 5, 'm:encre_de_sang': 0 })
  })

  it('ignore cases invalides, doublons et clés disparues', () => {
    expect(ranger(sac(2, { o0: 3, o1: 3, x: 1, o9: 99 })).cases).toEqual({ o0: 3, o1: 0 })
  })

  it('déplace vers une case vide, puis échange avec un occupant', () => {
    let s = ranger(sac(2))
    s = deplacer(s, 'o0', 7)
    expect(s.cases).toEqual({ o0: 7, o1: 1 })
    s = deplacer(s, 'o1', 7)
    expect(s.cases).toEqual({ o1: 7, o0: 1 })
  })

  it('met de côté ce qui dépasse quand le sac est plein', () => {
    const { parCase, enTrop } = grille(sac(TAILLE_SAC + 3))
    expect(parCase.every(Boolean)).toBe(true)
    expect(enTrop.map((e) => e.cle)).toEqual(['o40', 'o41', 'o42'])
  })

  it('ne liste pas les matières épuisées', () => {
    expect(entrees({ objets: [], matieres: { cuir_tanne: 0, encre_de_sang: 1 } })).toHaveLength(1)
  })
})
