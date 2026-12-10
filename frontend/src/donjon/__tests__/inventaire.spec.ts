import { describe, expect, it } from 'vitest'

import { ajouterButin } from '../inventaire'
import type { Objet } from '../types'

const objet = (id: string): Objet => ({
  id,
  type: 'arme',
  niveau: 1,
  rarete: 'commun',
  enchant: 0,
  nom: id,
  description: '',
  aura: null,
  stats: { degats: 10 },
})

describe('ajouterButin', () => {
  it('ajoute objets et matières sans écraser le reste', () => {
    const avant = { objets: [objet('a')], matieres: { encre_de_sang: 1 } }
    const apres = ajouterButin(avant, [
      objet('b'),
      { type: 'materiau', matiere: 'encre_de_sang', quantite: 2 },
      { type: 'materiau', matiere: 'cuir_tanne', quantite: 1 },
    ])
    expect(apres.objets.map((o) => o.id)).toEqual(['a', 'b'])
    expect(apres.matieres).toEqual({ encre_de_sang: 3, cuir_tanne: 1 })
    expect(avant.objets).toHaveLength(1)
    expect(apres.cases).toEqual({ a: 0, b: 1, 'm:encre_de_sang': 2, 'm:cuir_tanne': 3 })
  })

  it('garde les deux butins quand les réponses arrivent dans le désordre', () => {
    let sac = { objets: [objet('potion')], matieres: {} }
    sac = { ...sac, objets: sac.objets.filter((o) => o.id !== 'potion') }
    sac = ajouterButin(sac, [objet('boss')])
    sac = ajouterButin(sac, [objet('gardien')])
    expect(sac.objets.map((o) => o.id)).toEqual(['boss', 'gardien'])
  })

  it('ne double pas un objet déjà présent', () => {
    expect(ajouterButin({ objets: [objet('a')], matieres: {} }, [objet('a')]).objets).toHaveLength(
      1,
    )
  })
})
