import { describe, expect, it } from 'vitest'

import { dateDuJour, dollars, libelle, nomErreur, projeter } from '../formats'

const lisible = (texte: string) => texte.replace(/\s/g, ' ')

describe('projection du coût', () => {
  it('multiplie le coût moyen par le nombre d’énigmes', () => {
    expect(projeter('0.000246', 5000)).toBeCloseTo(1.23, 10)
    expect(projeter('0.002000', '100')).toBeCloseTo(0.2, 10)
  })

  it('ignore les décimales du nombre saisi', () => {
    expect(projeter('0.5', 3.9)).toBe(1.5)
  })

  it('vaut zéro quand le champ est vide', () => {
    expect(projeter('0.5', '')).toBe(0)
  })

  it.each([
    [null, 10],
    ['0.5', -1],
    ['0.5', 'abc'],
    ['0.5', Infinity],
  ])('ne projette rien pour %s et %s', (cout, quantite) => {
    expect(projeter(cout, quantite)).toBeNull()
  })
})

describe('formats', () => {
  it.each([
    ['0.000000', '0,00 $'],
    ['0.000700', '0,000700 $'],
    ['0.000645', '0,000645 $'],
    ['12.500000', '12,50 $'],
  ])('affiche %s en %s', (valeur, attendu) => {
    expect(lisible(dollars(valeur))).toBe(attendu)
  })

  it('affiche le jour sans décalage de fuseau', () => {
    expect(dateDuJour('2026-12-01')).toBe('01/12')
  })

  it('traduit les codes connus et garde les autres', () => {
    expect(libelle('hors_sujet')).toBe('Hors sujet')
    expect(libelle('nouveau_code')).toBe('nouveau_code')
    expect(nomErreur('coupee')).toBe('Réponse coupée')
  })
})
