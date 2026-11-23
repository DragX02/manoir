import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore, type Utilisateur } from '@/stores/session'
import { monterAvecRouteur, reponseJson, simulerServeur, trouverBouton } from '@/test/outils'

import BandeauVerification from '../BandeauVerification.vue'

const joueur: Utilisateur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Léa',
  est_admin: false,
  email_verifie: false,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter(utilisateur: Utilisateur | null = joueur) {
  const { wrapper, pinia } = await monterAvecRouteur(BandeauVerification)
  useSessionStore(pinia).utilisateur = utilisateur
  await flushPromises()
  return wrapper
}

afterEach(() => vi.unstubAllGlobals())

describe('BandeauVerification', () => {
  // Protège : le rappel nomme l'adresse concernée et propose de renvoyer le lien.
  it('rappelle de confirmer l’adresse e-mail', async () => {
    const wrapper = await monter()
    expect(wrapper.text()).toContain('joueur@example.com')
    expect(trouverBouton(wrapper.element, 'Renvoyer le lien')).toBeTruthy()
  })

  // Protège : une fois l'adresse confirmée, plus aucun rappel.
  it('disparaît quand l’adresse est vérifiée', async () => {
    const wrapper = await monter({ ...joueur, email_verifie: true })
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('ne s’affiche pas quand personne n’est connecté', async () => {
    const wrapper = await monter(null)
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('renvoie le lien et le confirme au joueur', async () => {
    const appels = simulerServeur({ 'POST /api/auth/verification/envoyer': () => reponseJson(204) })
    const wrapper = await monter()
    trouverBouton(wrapper.element, 'Renvoyer le lien').click()
    await flushPromises()
    expect(appels).toContain('POST /api/auth/verification/envoyer')
    expect(wrapper.get('[role="status"]').text()).toContain('Lien renvoyé')
  })

  // Protège : le message de la limite (429) est montré tel quel.
  it('affiche l’erreur quand le renvoi est refusé', async () => {
    simulerServeur({
      'POST /api/auth/verification/envoyer': () =>
        reponseJson(429, { detail: 'Trop de tentatives. Réessaie dans quelques minutes.' }),
    })
    const wrapper = await monter()
    trouverBouton(wrapper.element, 'Renvoyer le lien').click()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Trop de tentatives. Réessaie dans quelques minutes.',
    )
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
  })

  it('prévient quand le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    const wrapper = await monter()
    trouverBouton(wrapper.element, 'Renvoyer le lien').click()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Le serveur ne répond pas.')
  })
})
