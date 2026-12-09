import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'

import type { Objet, Profil } from '@/donjon/types'
import { useDonjonStore } from '@/stores/donjon'

import InventaireJeu from '../InventaireJeu.vue'

const objet = (o: Partial<Objet>): Objet => ({
  id: 'x',
  type: 'armure',
  niveau: 1,
  rarete: 'commun',
  enchant: 0,
  nom: 'Objet',
  description: '',
  aura: null,
  stats: {},
  ...o,
})

function monter() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const donjon = useDonjonStore()
  donjon.profil = {
    id: 3,
    pseudo: 'Lyra',
    intro_vue: true,
    classe: 'mage',
    niveau: 2,
    experience: 0,
    dans_niveau: 0,
    pour_niveau: 100,
    stats: {},
    competences: {},
    equipement: { torse: 't1' },
    potions_auto: {},
    apparence: {},
  } as Profil
  donjon.inventaire = {
    objets: [
      objet({ id: 't1', nom: 'Tenue du mage', emplacement: 'torse', stats: { armure: 3 } }),
      objet({
        id: 'h1',
        nom: 'Heaume noir',
        emplacement: 'tete',
        rarete: 'epique',
        stats: { armure: 4 },
      }),
      objet({ id: 'a1', nom: 'Bâton', type: 'arme', stats: { degats: 12 } }),
      objet({ id: 'p1', nom: 'Potion de vie', type: 'potion', sorte: 'vie', stats: { soin: 40 } }),
    ],
    matieres: { cuir_tanne: 2 },
  }
  const wrapper = mount(InventaireJeu, { global: { plugins: [pinia] } })
  return { wrapper, donjon }
}

const boutonDe = (wrapper: ReturnType<typeof monter>['wrapper'], nom: string) =>
  wrapper
    .findAll('div.rounded-md')
    .find((d) => d.text().includes(nom))!
    .get('button')

describe('InventaireJeu', () => {
  it('montre l’équipement porté, le sac, les potions et les matières', () => {
    const { wrapper } = monter()
    const porte = wrapper.get('[aria-label="Équipement porté"]').text()
    expect(porte).toContain('Tenue du mage')
    expect(wrapper.text()).toContain('Heaume noir')
    expect(wrapper.text()).toContain('Potion de vie')
    expect(wrapper.text()).toContain('Cuir tanné 2')
  })

  it('équiper une pièce la met à son emplacement et prévient la partie', async () => {
    const { wrapper, donjon } = monter()
    await boutonDe(wrapper, 'Heaume noir').trigger('click')
    expect(donjon.profil!.equipement.tete).toBe('h1')
    expect(donjon.tenue.tete).toBe('lourd')
    await boutonDe(wrapper, 'Bâton').trigger('click')
    expect(donjon.profil!.equipement.arme).toBe('a1')
    expect(wrapper.emitted('equipement')).toHaveLength(2)
  })

  it('retirer vide l’emplacement', async () => {
    const { wrapper, donjon } = monter()
    const ligne = wrapper.get('[aria-label="Équipement porté"]').findAll('li')[2]!
    await ligne.get('button').trigger('click')
    expect(donjon.profil!.equipement.torse).toBeUndefined()
    expect(wrapper.emitted('equipement')).toHaveLength(1)
  })

  it('le bouton Fermer ferme l’inventaire', async () => {
    const { wrapper } = monter()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Fermer')!
      .trigger('click')
    expect(wrapper.emitted('fermer')).toHaveLength(1)
  })
})
