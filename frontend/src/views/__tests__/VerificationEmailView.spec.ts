import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { monterAvecRouteur, reponseJson, simulerServeur } from '@/test/outils'

import VerificationEmailView from '../VerificationEmailView.vue'

const joueur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Léa',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter(chemin = '/verification-email?jeton=abc') {
  const { wrapper, pinia } = await monterAvecRouteur(VerificationEmailView, {}, chemin)
  await flushPromises()
  return { wrapper, session: useSessionStore(pinia) }
}

afterEach(() => vi.unstubAllGlobals())

describe('VerificationEmailView', () => {
  // Protège : le jeton du lien est bien envoyé au serveur.
  it('envoie le jeton du lien et confirme l’adresse', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(200, { detail: 'Adresse e-mail confirmée.' })
      }),
    )
    const { wrapper } = await monter()
    expect(corps).toEqual({ jeton: 'abc' })
    expect(wrapper.get('[role="status"]').text()).toContain('confirmée')
  })

  // Protège : un visiteur est renvoyé vers la connexion.
  it('propose la connexion à un visiteur', async () => {
    simulerServeur({ 'POST /api/auth/verification/confirmer': () => reponseJson(200, {}) })
    const { wrapper } = await monter()
    expect(wrapper.get('a[href="/connexion"]').text()).toBe('Se connecter')
  })

  // Protège : un joueur connecté retrouve son compte à jour, et son tableau de bord.
  it('rafraîchit le compte d’un joueur connecté et propose le tableau de bord', async () => {
    simulerServeur({
      'POST /api/auth/verification/confirmer': () => reponseJson(200, {}),
      'GET /api/auth/moi': () => reponseJson(200, joueur),
    })
    const { wrapper, pinia } = await monterAvecRouteur(
      VerificationEmailView,
      {},
      '/verification-email?jeton=abc',
    )
    // Le joueur était connecté avant d'ouvrir le lien : on le simule avant la fin du montage.
    useSessionStore(pinia).utilisateur = { ...joueur, email_verifie: false }
    await flushPromises()
    expect(useSessionStore(pinia).utilisateur?.email_verifie).toBe(true)
    expect(wrapper.find('a[href="/dashboard"]').exists()).toBe(true)
  })

  // Protège : un lien invalide ou expiré montre l'erreur du serveur, pas un écran vide.
  it('affiche l’erreur quand le lien est invalide', async () => {
    simulerServeur({
      'POST /api/auth/verification/confirmer': () =>
        reponseJson(400, { detail: 'Ce lien est invalide ou a expiré.' }),
    })
    const { wrapper } = await monter()
    expect(wrapper.get('[role="alert"]').text()).toBe('Ce lien est invalide ou a expiré.')
  })

  // Protège : une adresse sans jeton ne contacte même pas le serveur.
  it('refuse une adresse sans jeton', async () => {
    const appels = simulerServeur({})
    const { wrapper } = await monter('/verification-email')
    expect(wrapper.get('[role="alert"]').text()).toBe('Ce lien est invalide ou a expiré.')
    expect(appels).toEqual([])
  })

  it('prévient quand le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    const { wrapper } = await monter()
    expect(wrapper.get('[role="alert"]').text()).toBe('Le serveur ne répond pas.')
  })
})
