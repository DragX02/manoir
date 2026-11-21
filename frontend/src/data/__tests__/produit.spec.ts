import { describe, expect, it } from 'vitest'

import { liensSections } from '../navigation'
import { familles, nombreTypes, offres, progression, typesEnigmes } from '../produit'

describe('données du produit (produit.ts)', () => {
  it('contient les 12 types d’énigmes du cahier des charges', () => {
    expect(typesEnigmes).toHaveLength(12)
    expect(nombreTypes).toBe(12)
  })

  it('rattache chaque type à une famille existante', () => {
    const idsFamilles = familles.map((f) => f.id)
    for (const type of typesEnigmes) {
      expect(idsFamilles).toContain(type.famille)
    }
  })

  it('n’a aucun identifiant de type en double', () => {
    const ids = typesEnigmes.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('donne au moins un type à chacune des 3 familles', () => {
    expect(familles).toHaveLength(3)
    for (const famille of familles) {
      expect(typesEnigmes.some((t) => t.famille === famille.id)).toBe(true)
    }
  })

  it('reprend les règles de progression : niveaux 1 à 10, 4 réussites, 3 indices', () => {
    expect(progression).toEqual({ niveauMax: 10, reussitesParNiveau: 4, indicesParEnigme: 3 })
  })

  it('propose 3 offres dont les valeurs sont encore à définir (null)', () => {
    expect(offres).toHaveLength(3)
    for (const offre of offres) {
      expect(offre.nom).toBeNull()
      expect(offre.quotaEnigmes24h).toBeNull()
      expect(offre.prix).toBeNull()
    }
  })
})

describe('liens de sections (navigation.ts)', () => {
  it('ne contient que des ancres uniques', () => {
    const hrefs = liensSections.map((l) => l.href)
    for (const href of hrefs) expect(href.startsWith('#')).toBe(true)
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })
})
