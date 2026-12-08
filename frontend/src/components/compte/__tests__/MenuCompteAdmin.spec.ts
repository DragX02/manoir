import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { monterAvecRouteur } from '@/test/outils'

import MenuCompte from '../MenuCompte.vue'

let wrapper: VueWrapper

async function liensDuMenu(estAdmin: boolean) {
  const resultat = await monterAvecRouteur(MenuCompte, { attachTo: document.body }, '/dashboard')
  wrapper = resultat.wrapper as VueWrapper
  useSessionStore(resultat.pinia).utilisateur = {
    id: 1,
    email: 'lea@example.com',
    pseudo: 'Léa',
    est_admin: estAdmin,
    email_verifie: true,
    inscrit_le: '2026-11-10T19:00:00Z',
  }
  await flushPromises()
  await wrapper.get('button[aria-haspopup="menu"]').trigger('keydown', { key: 'Enter' })
  await flushPromises()
  return Array.from(document.body.querySelectorAll('a')).map((a) => a.getAttribute('href'))
}

afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
})

describe('lien vers l’administration', () => {
  it('apparaît pour un administrateur', async () => {
    expect(await liensDuMenu(true)).toEqual(['/compte', '/tableau-admin'])
  })

  it('n’apparaît pas pour un joueur', async () => {
    expect(await liensDuMenu(false)).toEqual(['/compte'])
  })
})
