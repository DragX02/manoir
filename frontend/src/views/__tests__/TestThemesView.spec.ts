import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { monterAvecRouteur, trouverBouton } from '@/test/outils'

import TestThemesView from '../TestThemesView.vue'

const crypte = {
  id: 1,
  nom: 'La Crypte de la Comtesse Écarlate',
  accroche: 'Sous la chapelle, la comtesse attend.',
  description: 'Une crypte creusée sous une chapelle en ruine.',
  ambiance: 'Des gouttes tombent dans le noir.',
  lieux: ['Ossuaire', 'Chapelle effondrée', 'Caveau', 'Bains de sang'],
  antagoniste: 'Comtesse Ysolde',
  cree_le: '2026-11-10T19:00:00Z',
}

function reponse(statut: number, corps: unknown) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  })
}

function simulerServeur(routes: Record<string, () => Response>) {
  const appels: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const cle = `${init?.method ?? 'GET'} ${url}`
      appels.push(cle)
      if (url === '/api/auth/csrf') return reponse(200, { csrf_token: 'jeton' })
      const route = routes[cle]
      if (!route) throw new Error(`Route non simulée : ${cle}`)
      return route()
    }),
  )
  return appels
}

async function monter() {
  const { wrapper } = await monterAvecRouteur(TestThemesView, {}, '/test/themes')
  await flushPromises()
  return wrapper
}

afterEach(() => vi.unstubAllGlobals())

describe('TestThemesView', () => {
  it('demande de se connecter quand l’API répond 401', async () => {
    simulerServeur({ 'GET /api/themes/': () => reponse(401, { detail: 'Unauthorized' }) })
    const wrapper = await monter()
    expect(wrapper.text()).toContain('Il faut être connecté')
    expect(wrapper.find('a[href="/connexion?redirection=/test/themes"]').exists()).toBe(true)
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('génère un thème et l’ajoute à la liste', async () => {
    let liste: unknown[] = []
    const appels = simulerServeur({
      'GET /api/themes/': () => reponse(200, liste),
      'POST /api/themes/': () => {
        liste = [crypte]
        return reponse(201, { theme: crypte, nouveau: true })
      },
    })
    const wrapper = await monter()
    expect(wrapper.text()).toContain('Thèmes enregistrés (0)')
    await wrapper.find('#idee').setValue('une crypte')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Nouveau, généré par l’IA')
    expect(wrapper.text()).toContain('Thèmes enregistrés (1)')
    expect(wrapper.text()).toContain('La Crypte de la Comtesse Écarlate')
    expect(appels).toContain('GET /api/auth/csrf')
  })

  it('indique quand le thème existait déjà', async () => {
    simulerServeur({
      'GET /api/themes/': () => reponse(200, [crypte]),
      'POST /api/themes/': () => reponse(200, { theme: crypte, nouveau: false }),
    })
    const wrapper = await monter()
    trouverBouton(wrapper.element, 'Surprends-moi').click()
    await flushPromises()
    expect(wrapper.text()).toContain('Déjà en base, aucun appel IA')
  })

  it('affiche l’erreur de l’IA', async () => {
    simulerServeur({
      'GET /api/themes/': () => reponse(200, []),
      'POST /api/themes/': () =>
        reponse(503, { detail: 'L’IA est indisponible.', categorie: 'panne' }),
    })
    const wrapper = await monter()
    trouverBouton(wrapper.element, 'Surprends-moi').click()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toBe('L’IA est indisponible. (panne, 503)')
  })
})
