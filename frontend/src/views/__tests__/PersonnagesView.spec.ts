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
    expect(wrapper.text()).toContain('Nouveau personnage')
  })

  it('cache la création quand les 3 places sont prises', async () => {
    simulerServeur({
      'GET /api/donjon/personnages': liste([ombre, novice, { ...novice, id: 3, pseudo: 'Tiers' }]),
    })
    const { wrapper } = await monter()
    expect(wrapper.text()).not.toContain('Nouveau personnage')
    expect(wrapper.text()).toContain('places sont prises')
  })

  it('crée un personnage puis ouvre le donjon', async () => {
    const appels = simulerServeur({
      'GET /api/donjon/personnages': liste([]),
      'POST /api/donjon/personnages': () => reponse(200, novice),
    })
    const { wrapper, routeur } = await monter()
    await wrapper.get('input').setValue('Novice')
    await cliquer(trouverBouton(wrapper.element, 'Mage'))
    await cliquer(trouverBouton(wrapper.element, 'Créer et descendre'))
    await flushPromises()
    const envoye = appels['POST /api/donjon/personnages'] as Record<string, unknown>
    expect(envoye).toMatchObject({ pseudo: 'Novice', classe: 'mage' })
    expect(envoye.apparence).toMatchObject({
      coiffure: expect.any(String),
      carrure: expect.any(Number),
    })
    await vi.waitFor(() => expect(routeur.currentRoute.value.name).toBe('donjon'))
  })

  it('retouche l’apparence d’un personnage existant', async () => {
    const appels = simulerServeur({
      'GET /api/donjon/personnages': liste([ombre]),
      'PUT /api/donjon/personnages/1/apparence': (corps) =>
        reponse(200, { ...ombre, apparence: (corps as { apparence: object }).apparence }),
    })
    const { wrapper } = await monter()
    await cliquer(trouverBouton(wrapper.element, 'Apparence'))
    await cliquer(trouverBouton(wrapper.element, 'Cheveux et couleurs'))
    await cliquer(trouverBouton(wrapper.element, 'Tresses'))
    await cliquer(trouverBouton(wrapper.element, 'Enregistrer'))
    await flushPromises()
    const envoye = appels['PUT /api/donjon/personnages/1/apparence'] as {
      apparence: { coiffure: string }
    }
    expect(envoye.apparence.coiffure).toBe('tresses')
    expect(wrapper.text()).not.toContain('Enregistrer')
  })

  it('refuse un pseudo trop court', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { wrapper } = await monter()
    await wrapper.get('input').setValue('ab')
    expect(trouverBouton(wrapper.element, 'Créer et descendre').disabled).toBe(true)
  })

  it('affiche le refus du serveur pour un pseudo pris', async () => {
    simulerServeur({
      'GET /api/donjon/personnages': liste([]),
      'POST /api/donjon/personnages': () =>
        reponse(409, { detail: 'Ce pseudo est déjà pris.', categorie: 'pseudo' }),
    })
    const { wrapper } = await monter()
    await wrapper.get('input').setValue('Ombre')
    await cliquer(trouverBouton(wrapper.element, 'Créer et descendre'))
    await flushPromises()
    expect(wrapper.text()).toContain('Ce pseudo est déjà pris.')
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
