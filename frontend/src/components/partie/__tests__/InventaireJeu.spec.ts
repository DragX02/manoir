import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'

import type { Profil } from '@/donjon/types'
import { useDonjonStore } from '@/stores/donjon'

import InventaireJeu from '../InventaireJeu.vue'

function monter() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const donjon = useDonjonStore()
  donjon.profil = {
    id: 3,
    classe: 'mage',
    niveau: 2,
    equipement: {},
    potions_auto: {},
    stats: {},
    competences: {},
    apparence: {},
  } as unknown as Profil
  donjon.inventaire = { objets: [], matieres: { cuir_tanne: 2 } }
  return mount(InventaireJeu, {
    global: { plugins: [pinia], stubs: { ScenePersonnage: true } },
    attachTo: document.body,
  })
}

describe('InventaireJeu', () => {
  it('ouvre une fenêtre modale avec le sac en grille', () => {
    const wrapper = monter()
    expect(wrapper.get('[role="dialog"]').attributes('aria-modal')).toBe('true')
    expect(wrapper.findAll('.sac-case')).toHaveLength(40)
    wrapper.unmount()
  })

  it('Échap et le bouton Fermer ferment', async () => {
    const wrapper = monter()
    await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    await wrapper.get('header button').trigger('click')
    expect(wrapper.emitted('fermer')).toHaveLength(2)
    wrapper.unmount()
  })
})
