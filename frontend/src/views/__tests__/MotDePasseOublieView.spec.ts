import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { monterAvecRouteur, reponseJson, simulerServeur } from '@/test/outils'

import MotDePasseOublieView from '../MotDePasseOublieView.vue'

async function monter() {
  const { wrapper } = await monterAvecRouteur(MotDePasseOublieView, {}, '/mot-de-passe-oublie')
  return wrapper
}

async function envoyer(wrapper: Awaited<ReturnType<typeof monter>>) {
  await wrapper.get('#email').setValue('joueur@example.com')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

afterEach(() => vi.unstubAllGlobals())

describe('MotDePasseOublieView', () => {
  it('demande l’adresse e-mail', async () => {
    const wrapper = await monter()
    expect(wrapper.get('h1').text()).toBe('Mot de passe oublié')
    expect(wrapper.get('#email').attributes('type')).toBe('email')
  })

  it('envoie l’adresse au serveur', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(204)
      }),
    )
    await envoyer(await monter())
    expect(corps).toEqual({ email: 'joueur@example.com' })
  })

  // Protège : le message ne dit jamais si le compte existe, il reste le même dans tous les cas.
  it('confirme l’envoi sans dire si le compte existe', async () => {
    simulerServeur({ 'POST /api/auth/mot-de-passe-oublie': () => reponseJson(204) })
    const wrapper = await monter()
    await envoyer(wrapper)
    const message = wrapper.get('[role="status"]').text()
    expect(message).toContain('Si un compte existe')
    expect(message).toContain('joueur@example.com')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  // Protège : la limite de demandes (429) est affichée, le formulaire reste utilisable.
  it('affiche le blocage après trop de demandes', async () => {
    simulerServeur({
      'POST /api/auth/mot-de-passe-oublie': () =>
        reponseJson(429, { detail: 'Trop de tentatives. Réessaie dans quelques minutes.' }),
    })
    const wrapper = await monter()
    await envoyer(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe(
      'Trop de tentatives. Réessaie dans quelques minutes.',
    )
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('prévient quand le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    const wrapper = await monter()
    await envoyer(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Le serveur ne répond pas.')
  })

  it('permet de revenir à la connexion', async () => {
    const wrapper = await monter()
    expect(wrapper.find('a[href="/connexion"]').exists()).toBe(true)
  })
})
