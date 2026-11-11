import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { monterAvecRouteur, reponseJson, simulerServeur } from '@/test/outils'

import ReinitialisationMotDePasseView from '../ReinitialisationMotDePasseView.vue'

const CHEMIN = '/reinitialisation-mot-de-passe?uid=MQ&jeton=abc-def'

async function monter(chemin = CHEMIN) {
  const { wrapper } = await monterAvecRouteur(ReinitialisationMotDePasseView, {}, chemin)
  return wrapper
}

async function enregistrer(wrapper: Awaited<ReturnType<typeof monter>>) {
  await wrapper.get('#nouveau-mot-de-passe').setValue('Un-mot-de-passe-solide-42')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

afterEach(() => vi.unstubAllGlobals())

describe('ReinitialisationMotDePasseView', () => {
  it('affiche le formulaire quand le lien a ses deux paramètres', async () => {
    const wrapper = await monter()
    expect(wrapper.get('#nouveau-mot-de-passe').attributes('autocomplete')).toBe('new-password')
    // L'œil du mot de passe est bien présent.
    expect(wrapper.find('button[aria-label="Afficher le mot de passe"]').exists()).toBe(true)
  })

  // Protège : l'identifiant et le jeton du lien sont envoyés avec le nouveau mot de passe.
  it('envoie le lien et le nouveau mot de passe', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(204)
      }),
    )
    await enregistrer(await monter())
    expect(corps).toEqual({
      uid: 'MQ',
      jeton: 'abc-def',
      nouveau_password: 'Un-mot-de-passe-solide-42',
    })
  })

  it('annonce la réussite et propose de se connecter', async () => {
    simulerServeur({ 'POST /api/auth/mot-de-passe-reinitialiser': () => reponseJson(204) })
    const wrapper = await monter()
    await enregistrer(wrapper)
    expect(wrapper.get('[role="status"]').text()).toContain('Ton mot de passe est modifié')
    expect(wrapper.get('a[href="/connexion"]').text()).toBe('Se connecter')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  // Protège : un mot de passe refusé reste sur le formulaire, avec le message sous le champ.
  it('affiche les erreurs du nouveau mot de passe', async () => {
    simulerServeur({
      'POST /api/auth/mot-de-passe-reinitialiser': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: { nouveau_password: ['Ce mot de passe est trop courant.'] },
        }),
    })
    const wrapper = await monter()
    await enregistrer(wrapper)
    expect(wrapper.get('#nouveau-mot-de-passe-erreur').text()).toBe(
      'Ce mot de passe est trop courant.',
    )
    expect(wrapper.find('form').exists()).toBe(true)
  })

  // Protège : un lien expiré ou déjà utilisé mène à une nouvelle demande, pas à une impasse.
  it('propose une nouvelle demande quand le lien est invalide', async () => {
    simulerServeur({
      'POST /api/auth/mot-de-passe-reinitialiser': () =>
        reponseJson(400, { detail: 'Ce lien est invalide ou a expiré.' }),
    })
    const wrapper = await monter()
    await enregistrer(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Ce lien est invalide ou a expiré.')
    expect(wrapper.find('a[href="/mot-de-passe-oublie"]').exists()).toBe(true)
    expect(wrapper.find('form').exists()).toBe(false)
  })

  // Protège : sans paramètres, on n'affiche même pas de formulaire et on ne contacte pas le serveur.
  it.each([
    '/reinitialisation-mot-de-passe',
    '/reinitialisation-mot-de-passe?uid=MQ',
    '/reinitialisation-mot-de-passe?jeton=abc',
  ])('refuse le lien incomplet %s', async (chemin) => {
    const appels = simulerServeur({})
    const wrapper = await monter(chemin)
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.get('[role="alert"]').text()).toBe('Ce lien est invalide ou a expiré.')
    expect(appels).toEqual([])
  })

  it('prévient quand le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    const wrapper = await monter()
    await enregistrer(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Le serveur ne répond pas.')
  })
})
