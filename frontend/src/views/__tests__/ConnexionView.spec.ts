import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { monterAvecRouteur, reponseJson, simulerServeur } from '@/test/outils'

import ConnexionView from '../ConnexionView.vue'

const joueur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Joueur',
  est_admin: false,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter(chemin = '/connexion') {
  return monterAvecRouteur(ConnexionView, {}, chemin)
}

async function remplirEtEnvoyer(wrapper: Awaited<ReturnType<typeof monter>>['wrapper']) {
  await wrapper.get('#email').setValue('joueur@example.com')
  await wrapper.get('#mot-de-passe').setValue('secret')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

afterEach(() => vi.unstubAllGlobals())

describe('ConnexionView', () => {
  // Protège : les champs ont une étiquette liée et le bon type, pour les lecteurs d'écran et les gestionnaires de mots de passe.
  it('affiche un formulaire accessible', async () => {
    const { wrapper } = await monter()
    expect(wrapper.get('label[for="email"]').text()).toBe('Adresse e-mail')
    expect(wrapper.get('#email').attributes('type')).toBe('email')
    expect(wrapper.get('#mot-de-passe').attributes('type')).toBe('password')
    expect(wrapper.get('#mot-de-passe').attributes('autocomplete')).toBe('current-password')
  })

  // Protège : une connexion réussie envoie les identifiants et mène au tableau de bord.
  it('connecte le joueur et va au tableau de bord', async () => {
    let corps: unknown
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        corps = JSON.parse(String(init?.body))
        return reponseJson(200, joueur)
      }),
    )
    const { wrapper, routeur } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(corps).toEqual({ email: 'joueur@example.com', password: 'secret' })
    // La page est chargée à la demande : on attend la fin de la navigation.
    await vi.waitFor(() => expect(routeur.currentRoute.value.path).toBe('/dashboard'))
  })

  // Protège : on revient sur la page qui demandait la connexion.
  it('retourne sur la page demandée (?redirection=)', async () => {
    simulerServeur({ 'POST /api/auth/connexion': () => reponseJson(200, joueur) })
    const { wrapper, routeur } = await monter('/connexion?redirection=/test/themes')
    await remplirEtEnvoyer(wrapper)
    // La page demandée est chargée à la demande : on attend la fin de la navigation.
    await vi.waitFor(() => expect(routeur.currentRoute.value.path).toBe('/test/themes'))
  })

  // Protège : une redirection vers un autre site est ignorée.
  it('ignore une redirection vers un autre site', async () => {
    simulerServeur({ 'POST /api/auth/connexion': () => reponseJson(200, joueur) })
    const { wrapper, routeur } = await monter('/connexion?redirection=//pirate.example')
    await remplirEtEnvoyer(wrapper)
    await vi.waitFor(() => expect(routeur.currentRoute.value.path).toBe('/dashboard'))
  })

  // Protège : identifiants faux, le message du serveur est affiché et on reste sur la page.
  it('affiche l’erreur quand les identifiants sont faux', async () => {
    simulerServeur({
      'POST /api/auth/connexion': () =>
        reponseJson(401, { detail: 'E-mail ou mot de passe incorrect.' }),
    })
    const { wrapper, routeur } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('E-mail ou mot de passe incorrect.')
    expect(routeur.currentRoute.value.path).toBe('/connexion')
  })

  // Protège : une erreur de champ (422) s'affiche sous le champ et le relie à l'input (aria).
  it('affiche l’erreur sous le champ concerné', async () => {
    simulerServeur({
      'POST /api/auth/connexion': () =>
        reponseJson(422, {
          detail: 'Données invalides.',
          erreurs: { email: ['Ce champ est obligatoire.'] },
        }),
    })
    const { wrapper } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(wrapper.get('#email-erreur').text()).toBe('Ce champ est obligatoire.')
    expect(wrapper.get('#email').attributes('aria-invalid')).toBe('true')
    expect(wrapper.get('#email').attributes('aria-describedby')).toBe('email-erreur')
  })

  // Protège : serveur éteint, un message clair plutôt qu'un écran figé.
  it('prévient quand le serveur ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    const { wrapper } = await monter()
    await remplirEtEnvoyer(wrapper)
    expect(wrapper.get('[role="alert"]').text()).toBe('Le serveur ne répond pas.')
  })

  // Protège : pas de double envoi pendant que la requête est en cours.
  it('désactive le bouton pendant l’envoi', async () => {
    let terminer: (r: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
        return new Promise<Response>((resolve) => (terminer = resolve))
      }),
    )
    const { wrapper } = await monter()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    terminer(reponseJson(401, { detail: 'E-mail ou mot de passe incorrect.' }))
    await flushPromises()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  // Protège : le lien vers l'inscription garde la redirection demandée.
  it('renvoie vers l’inscription en gardant la redirection', async () => {
    const { wrapper } = await monter('/connexion?redirection=/test/themes')
    const lien = wrapper.get('a[href^="/inscription"]')
    expect(lien.attributes('href')).toBe('/inscription?redirection=/test/themes')
  })
})
