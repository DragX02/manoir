import { describe, expect, it } from 'vitest'

import { METAL, empreinte, icone } from '../icones'
import type { Objet } from '../types'

const objet = (o: Partial<Objet>): Objet => ({
  id: 'lame-1',
  type: 'arme',
  niveau: 1,
  rarete: 'rare',
  enchant: 0,
  nom: 'Lame',
  description: '',
  aura: null,
  stats: {},
  ...o,
})

describe('icones', () => {
  it('une arme garde la même forme pour le même objet', () => {
    const a = icone({ cle: 'lame-1', genre: 'objet', objet: objet({}) })
    const b = icone({ cle: 'lame-1', genre: 'objet', objet: objet({}) })
    expect(a.forme).toBe(b.forme)
    expect(['epee', 'hache', 'masse', 'baton']).toContain(a.forme)
    expect(empreinte('lame-1')).toBe(empreinte('lame-1'))
  })

  it('le cadre suit la rareté, même pour un objet inconnu', () => {
    const inconnu = icone({ cle: 'x', genre: 'objet', objet: objet({ identifie: false }) })
    expect(inconnu.inconnu).toBe(true)
    expect(inconnu.cadre).toBe(METAL.rare)
    expect(inconnu.matiere).not.toBe(METAL.rare)
    expect(inconnu.enchant).toBe(0)
  })

  it('une armure prend la forme de son emplacement, une potion sa couleur de sorte', () => {
    expect(
      icone({ cle: 'g', genre: 'objet', objet: objet({ type: 'armure', emplacement: 'mains' }) })
        .forme,
    ).toBe('mains')
    const vie = icone({ cle: 'p', genre: 'objet', objet: objet({ type: 'potion', sorte: 'vie' }) })
    const mana = icone({
      cle: 'p',
      genre: 'objet',
      objet: objet({ type: 'potion', sorte: 'mana' }),
    })
    expect(vie.liquide).not.toBe(mana.liquide)
  })

  it('l’aura et l’enchantement apparaissent sur un objet enchanté', () => {
    const i = icone({ cle: 'x', genre: 'objet', objet: objet({ enchant: 7 }) })
    expect(i.enchant).toBe(7)
    expect(i.aura).toBeTruthy()
  })

  it('matières et parchemins ont leur icône, le parchemin inconnu un point d’interrogation', () => {
    expect(
      icone({ cle: 'm:a', genre: 'matiere', matiere: 'encre_de_sang', quantite: 3 }),
    ).toMatchObject({
      forme: 'encre',
      quantite: 3,
    })
    expect(
      icone({ cle: 'm:b', genre: 'matiere', matiere: 'parchemin_inconnu', quantite: 1 }),
    ).toMatchObject({ forme: 'parchemin', inconnu: true })
  })
})
