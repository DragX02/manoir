import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { cliquer, monterAvecRouteur, trouverBouton } from '@/test/outils'

import PersonnagesView from '../PersonnagesView.vue'

const ombre = {
  id: 1,
  pseudo: 'Ombre',
  classe: 'assassin',
  niveau: 4,
  intro_vue: true,
  apparence: {},
}
const novice = {
  id: 2,
  pseudo: 'Novice',
  classe: 'mage',
  niveau: 1,
  intro_vue: false,
  apparence: {},
}

function reponse(statut: number, corps: unknown) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  })
}

function simulerServeur(routes: Record<string, (corps?: unknown) => Response>) {
  const appels: Record<string, unknown> = {}
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const cle = `${init?.method ?? 'GET'} ${url}`
      if (url === '/api/auth/csrf') return reponse(200, { csrf_token: 'jeton' })
      const route = routes[cle]
      if (!route) return reponse(404, { detail: `Route non simulée : ${cle}` })
      appels[cle] = init?.body ? JSON.parse(init.body as string) : true
      return route(appels[cle])
    }),
  )
  return appels
}

const liste = (personnages: unknown[]) => () => reponse(200, { personnages, max: 3, actif: null })

async function monter() {
  const resultat = await monterAvecRouteur(PersonnagesView, {}, '/donjon/personnages')
  await flushPromises()
  return resultat
}

afterEach(() => vi.unstubAllGlobals())

describe('PersonnagesView', () => {
  it('liste les personnages et les places libres', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([ombre, novice]) })
    const { wrapper } = await monter()
    expect(wrapper.text()).toContain('Ombre')
    expect(wrapper.text()).toContain('Novice')
    expect(wrapper.text()).toContain('jamais descendu')
    expect(wrapper.text().match(/Place libre/g)).toHaveLength(1)
    expect(wrapper.text()).toContain('Créer un personnage')
  })

  it('cache la création quand les 3 places sont prises', async () => {
    simulerServeur({
      'GET /api/donjon/personnages': liste([ombre, novice, { ...novice, id: 3, pseudo: 'Tiers' }]),
    })
    const { wrapper } = await monter()
    expect(wrapper.text()).not.toContain('Créer un personnage')
    expect(wrapper.text()).toContain('places sont prises')
  })

  it('ouvre l’écran de création plein écran', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([ombre]) })
    const { wrapper, routeur } = await monter()
    await cliquer(trouverBouton(wrapper.element, 'Créer un personnage'))
    await vi.waitFor(() => expect(routeur.currentRoute.value.name).toBe('creation-personnage'))
  })

  it('ouvre l’apparence d’un personnage existant', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([ombre]) })
    const { wrapper, routeur } = await monter()
    await cliquer(trouverBouton(wrapper.element, 'Apparence'))
    await vi.waitFor(() => expect(routeur.currentRoute.value.query.id).toBe('1'))
  })

  it('montre les places verrouillées et les étages restants', async () => {
    simulerServeur({
      'GET /api/donjon/personnages': () =>
        reponse(200, {
          personnages: [ombre],
          max: 4,
          actif: null,
          plafond: 6,
          etages_reussis: 13,
          etages_par_place: 10,
        }),
    })
    const { wrapper } = await monter()
    expect(wrapper.text().match(/Place libre/g)).toHaveLength(3)
    expect(wrapper.text().match(/Place verrouillée/g)).toHaveLength(2)
    expect(wrapper.text()).toContain('3 / 10 étages réussis')
  })

  it('les flèches changent de classe dans l’aperçu', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { wrapper } = await monter()
    expect(wrapper.text()).toContain('Guerrier')
    await cliquer(wrapper.get('button[aria-label="Classe suivante"]').element as HTMLButtonElement)
    expect(wrapper.text()).toContain('Mage')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    await flushPromises()
    expect(wrapper.find('section[aria-label="Aperçu du personnage"]').text()).toContain('Guerrier')
  })

  it('choisit un personnage existant', async () => {
    const appels = simulerServeur({
      'GET /api/donjon/personnages': liste([ombre]),
      'POST /api/donjon/personnages/1/choisir': () => reponse(200, {}),
    })
    const { wrapper, routeur } = await monter()
    await cliquer(trouverBouton(wrapper.element, 'Jouer'))
    await flushPromises()
    expect(appels['POST /api/donjon/personnages/1/choisir']).toBe(true)
    await vi.waitFor(() => expect(routeur.currentRoute.value.name).toBe('donjon'))
  })

  it('demande confirmation avant de supprimer', async () => {
    let personnages: unknown[] = [ombre]
    const appels = simulerServeur({
      'GET /api/donjon/personnages': () => liste(personnages)(),
      'DELETE /api/donjon/personnages/1': () => {
        personnages = []
        return reponse(200, { supprime: 1 })
      },
    })
    const { wrapper } = await monter()
    await cliquer(trouverBouton(wrapper.element, 'Supprimer'))
    expect(appels['DELETE /api/donjon/personnages/1']).toBeUndefined()
    expect(wrapper.text()).toContain('Supprimer Ombre ?')
    await cliquer(trouverBouton(wrapper.element, 'Oui, supprimer'))
    await flushPromises()
    expect(appels['DELETE /api/donjon/personnages/1']).toBe(true)
    expect(wrapper.text()).not.toContain('Ombre')
  })
})
