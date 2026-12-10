import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { cliquer, monterAvecRouteur, trouverBouton } from '@/test/outils'

import CreationPersonnageView from '../CreationPersonnageView.vue'

const ombre = {
  id: 1,
  pseudo: 'Ombre',
  classe: 'assassin',
  niveau: 4,
  intro_vue: true,
  apparence: { coiffure: 'courte' },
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

const liste =
  (personnages: unknown[], extra: Record<string, number> = {}) =>
  () =>
    reponse(200, {
      personnages,
      max: 3,
      actif: null,
      plafond: 6,
      etages_reussis: 0,
      etages_par_place: 10,
      ...extra,
    })

async function monter(chemin = '/donjon/creation') {
  const resultat = await monterAvecRouteur(CreationPersonnageView, {}, chemin)
  await flushPromises()
  return resultat
}

const classeChoisie = (racine: Element) =>
  racine.querySelector('button[aria-pressed="true"]')?.textContent ?? ''

afterEach(() => vi.unstubAllGlobals())

describe('CreationPersonnageView', () => {
  it('occupe tout l’écran avec classes, aperçu et options', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { wrapper } = await monter()
    const principal = wrapper.get('main')
    expect(principal.classes()).toContain('fixed')
    expect(principal.classes()).toContain('inset-0')
    expect(wrapper.find('[aria-label="Classes et places"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="Aperçu du héros"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Au hasard')
  })

  it('les flèches et les touches changent de classe', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { wrapper } = await monter()
    expect(classeChoisie(wrapper.element)).toContain('Guerrier')
    await cliquer(wrapper.get('button[aria-label="Classe suivante"]').element as HTMLButtonElement)
    expect(classeChoisie(wrapper.element)).toContain('Mage')
    await cliquer(
      wrapper.get('button[aria-label="Classe précédente"]').element as HTMLButtonElement,
    )
    expect(classeChoisie(wrapper.element)).toContain('Guerrier')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    await flushPromises()
    expect(classeChoisie(wrapper.element)).toContain('Démon')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await flushPromises()
    expect(classeChoisie(wrapper.element)).toContain('Guerrier')
  })

  it('Échap revient à la liste', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { routeur } = await monter()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await vi.waitFor(() => expect(routeur.currentRoute.value.name).toBe('personnages'))
  })

  it('crée un personnage avec son apparence', async () => {
    const appels = simulerServeur({
      'GET /api/donjon/personnages': liste([]),
      'POST /api/donjon/personnages': () => reponse(200, { ...ombre, id: 2, pseudo: 'Novice' }),
    })
    const { wrapper, routeur } = await monter()
    await wrapper.get('input').setValue('Novice')
    await cliquer(trouverBouton(wrapper.element, 'Mage'))
    await cliquer(trouverBouton(wrapper.element, 'Cheveux et couleurs'))
    await cliquer(trouverBouton(wrapper.element, 'Tresses'))
    await cliquer(trouverBouton(wrapper.element, 'Créer et descendre'))
    await flushPromises()
    const envoye = appels['POST /api/donjon/personnages'] as Record<string, unknown>
    expect(envoye).toMatchObject({ pseudo: 'Novice', classe: 'mage' })
    expect(envoye.apparence).toMatchObject({ coiffure: 'tresses' })
    await vi.waitFor(() => expect(routeur.currentRoute.value.name).toBe('donjon'))
  })

  it('envoie l’origine choisie, égaré par défaut', async () => {
    const appels = simulerServeur({
      'GET /api/donjon/personnages': liste([]),
      'POST /api/donjon/personnages': () => reponse(200, { ...ombre, id: 2, pseudo: 'Novice' }),
    })
    const { wrapper } = await monter()
    expect(wrapper.get<HTMLInputElement>('input[value="egare"]').element.checked).toBe(true)
    await wrapper.get('input[name="pseudo"], input:not([type])').setValue('Novice')
    await wrapper.get('input[value="heritier"]').setValue(true)
    await cliquer(trouverBouton(wrapper.element, 'Créer et descendre'))
    await flushPromises()
    expect(appels['POST /api/donjon/personnages']).toMatchObject({ origine: 'heritier' })
  })

  it('refuse un pseudo trop court', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { wrapper } = await monter()
    await wrapper.get('input').setValue('ab')
    expect(trouverBouton(wrapper.element, 'Créer et descendre').disabled).toBe(true)
  })

  it('affiche le refus du serveur', async () => {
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

  it('liste les places, verrouillées comprises, et explique comment les débloquer', async () => {
    simulerServeur({
      'GET /api/donjon/personnages': liste([ombre], { max: 4, etages_reussis: 17 }),
    })
    const { wrapper } = await monter()
    const places = wrapper.get('[data-testid="places"]').text()
    expect(places).toContain('Ombre')
    expect(places.match(/Place libre/g)).toHaveLength(3)
    expect(places.match(/Place verrouillée/g)).toHaveLength(2)
    expect(places).toContain('7 / 10')
    await cliquer(trouverBouton(wrapper.element, 'Débloquer une place'))
    expect(wrapper.text()).toContain('Encore 3 étage(s)')
  })

  it('bloque la création quand toutes les places sont prises', async () => {
    const pleins = [1, 2, 3].map((id) => ({ ...ombre, id, pseudo: `P${id}` }))
    simulerServeur({ 'GET /api/donjon/personnages': liste(pleins) })
    const { wrapper } = await monter()
    expect(wrapper.text()).toContain('Toutes tes places sont prises')
    await wrapper.get('input').setValue('Novice')
    expect(trouverBouton(wrapper.element, 'Créer et descendre').disabled).toBe(true)
  })

  it('retouche l’apparence d’un personnage existant', async () => {
    const appels = simulerServeur({
      'GET /api/donjon/personnages': liste([ombre]),
      'PUT /api/donjon/personnages/1/apparence': (corps) =>
        reponse(200, { ...ombre, apparence: (corps as { apparence: object }).apparence }),
    })
    const { wrapper, routeur } = await monter('/donjon/creation?id=1')
    expect(wrapper.text()).toContain('Apparence de Ombre')
    expect(classeChoisie(wrapper.element)).toContain('Assassin')
    expect(wrapper.find('button[aria-label="Classe suivante"]').exists()).toBe(false)
    await cliquer(trouverBouton(wrapper.element, 'Cheveux et couleurs'))
    await cliquer(trouverBouton(wrapper.element, 'Chignon'))
    await cliquer(trouverBouton(wrapper.element, 'Enregistrer l’apparence'))
    await flushPromises()
    const envoye = appels['PUT /api/donjon/personnages/1/apparence'] as {
      apparence: { coiffure: string }
    }
    expect(envoye.apparence.coiffure).toBe('chignon')
    await vi.waitFor(() => expect(routeur.currentRoute.value.name).toBe('personnages'))
  })

  it('les boutons de zoom restent dans les bornes', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { wrapper } = await monter()
    const plus = wrapper.get('button[aria-label="Zoomer"]').element as HTMLButtonElement
    for (let i = 0; i < 20; i++) await cliquer(plus)
    const scene = wrapper.findComponent({ name: 'ScenePersonnage' })
    expect(scene.props('zoom')).toBeCloseTo(0.55)
    const moins = wrapper.get('button[aria-label="Dézoomer"]').element as HTMLButtonElement
    for (let i = 0; i < 20; i++) await cliquer(moins)
    expect(scene.props('zoom')).toBeCloseTo(1.6)
  })

  it('l’onglet visage cadre la tête', async () => {
    simulerServeur({ 'GET /api/donjon/personnages': liste([]) })
    const { wrapper } = await monter()
    const scene = wrapper.findComponent({ name: 'ScenePersonnage' })
    expect(scene.props('cadrage')).toBe('corps')
    await cliquer(trouverBouton(wrapper.element, 'Visage'))
    expect(scene.props('cadrage')).toBe('visage')
    await cliquer(trouverBouton(wrapper.element, 'Cheveux et couleurs'))
    expect(scene.props('cadrage')).toBe('visage')
  })
})
