import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Inventaire, Objet, Profil } from '@/donjon/types'
import { useDonjonStore } from '@/stores/donjon'

import SacGrille from '../SacGrille.vue'

const objet = (id: string, o: Partial<Objet> = {}): Objet => ({
  id,
  type: 'armure',
  emplacement: 'torse',
  niveau: 2,
  rarete: 'commun',
  enchant: 0,
  nom: id,
  description: '',
  aura: null,
  stats: { armure: 3 },
  ...o,
})

function reponse(statut: number, corps: unknown) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  })
}

function serveur(routes: Record<string, (corps: Record<string, unknown>) => Response>) {
  const appels: [string, Record<string, unknown>][] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/auth/csrf') return reponse(200, { csrf_token: 'jeton' })
      const corps = init?.body ? JSON.parse(init.body as string) : {}
      appels.push([url, corps])
      const route = routes[url]
      return route ? route(corps) : reponse(404, { detail: 'non simulé' })
    }),
  )
  return appels
}

function monter(inventaire: Inventaire, equipement: Record<string, string> = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const donjon = useDonjonStore()
  donjon.profil = { id: 1, classe: 'mage', equipement } as unknown as Profil
  donjon.inventaire = inventaire
  const wrapper = mount(SacGrille, { global: { plugins: [pinia] }, attachTo: document.body })
  return { wrapper, donjon }
}

const caseN = (w: ReturnType<typeof mount>, n: number) => w.findAll('.sac-case')[n]!
const bouton = (w: ReturnType<typeof mount>, texte: string) =>
  w.findAll('button').find((b) => b.text().startsWith(texte))

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('SacGrille', () => {
  it('montre chaque objet en icône dans sa case, l’inconnu avec son type et sa rareté', () => {
    const { wrapper } = monter(
      {
        objets: [
          objet('t1', { nom: 'Tenue' }),
          objet('x1', { type: 'arme', nom: 'Arme inconnue', rarete: 'epique', identifie: false }),
        ],
        matieres: { parchemin_identification: 2 },
      },
      { torse: 't1' },
    )
    expect(caseN(wrapper, 0).attributes('aria-label')).toBe('Case 1, Tenue, porté')
    expect(caseN(wrapper, 1).attributes('aria-label')).toBe('Case 2, Arme inconnue (épique)')
    expect(caseN(wrapper, 2).attributes('aria-label')).toBe("Case 3, Parchemin d'identification ×2")
    expect(caseN(wrapper, 1).find('svg').attributes('data-inconnu')).toBe('true')
    expect(caseN(wrapper, 3).attributes('aria-label')).toBe('Case 4, vide')
  })

  it('équiper un objet connu le porte et prévient le parent', async () => {
    const { wrapper, donjon } = monter({
      objets: [objet('h1', { emplacement: 'tete', nom: 'Heaume', stats: { armure: 4 } })],
      matieres: {},
    })
    await caseN(wrapper, 0).trigger('click')
    expect(wrapper.text()).toContain('+4 armure face à rien')
    await bouton(wrapper, 'Équiper')!.trigger('click')
    expect(donjon.profil!.equipement.tete).toBe('h1')
    expect(wrapper.emitted('equipement')).toHaveLength(1)
  })

  it('un objet inconnu ne s’équipe pas et s’identifie avec un parchemin', async () => {
    const connu = objet('x1', { nom: 'Lame des cendres', type: 'arme', stats: { degats: 30 } })
    const appels = serveur({
      '/api/donjon/inventaire/identifier': () =>
        reponse(200, {
          objet: connu,
          inventaire: { objets: [connu], matieres: {}, cases: { x1: 0 } },
        }),
    })
    const { wrapper, donjon } = monter({
      objets: [objet('x1', { type: 'arme', nom: 'Arme inconnue', identifie: false, stats: {} })],
      matieres: { parchemin_identification: 1 },
    })
    await caseN(wrapper, 0).trigger('click')
    expect(bouton(wrapper, 'Équiper')!.attributes('disabled')).toBeDefined()
    await caseN(wrapper, 0).trigger('dblclick')
    expect(donjon.profil!.equipement.arme).toBeUndefined()
    await bouton(wrapper, 'Identifier (1)')!.trigger('click')
    await flushPromises()
    expect(appels).toContainEqual(['/api/donjon/inventaire/identifier', { cle: 'x1' }])
    expect(donjon.inventaire.objets[0]!.nom).toBe('Lame des cendres')
    expect(wrapper.text()).toContain('C’était Lame des cendres')
  })

  it('au clavier : Entrée prend, les flèches visent, Entrée pose dans la case', async () => {
    const appels = serveur({
      '/api/donjon/inventaire/deplacer': (c) =>
        reponse(200, {
          inventaire: { objets: [objet('t1')], matieres: {}, cases: { t1: c.case } },
        }),
    })
    const { wrapper, donjon } = monter({ objets: [objet('t1')], matieres: {} })
    const premiere = caseN(wrapper, 0)
    await premiere.trigger('keydown', { key: 'Enter' })
    expect(wrapper.text()).toContain('pris')
    await premiere.trigger('keydown', { key: 'ArrowRight' })
    await caseN(wrapper, 1).trigger('keydown', { key: 'ArrowDown' })
    expect(caseN(wrapper, 9).attributes('tabindex')).toBe('0')
    await caseN(wrapper, 9).trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(appels).toContainEqual(['/api/donjon/inventaire/deplacer', { cle: 't1', case: 9 }])
    expect(donjon.inventaire.cases).toEqual({ t1: 9 })
  })

  it('Échap annule un objet pris sans fermer l’inventaire', async () => {
    const { wrapper } = monter({ objets: [objet('t1')], matieres: {} })
    const parent = vi.fn()
    wrapper.element.parentElement!.addEventListener('keydown', parent)
    await caseN(wrapper, 0).trigger('keydown', { key: 'Enter' })
    await caseN(wrapper, 0).trigger('keydown', { key: 'Escape' })
    expect(parent).not.toHaveBeenCalled()
    await caseN(wrapper, 0).trigger('keydown', { key: 'Escape' })
    expect(parent).toHaveBeenCalledTimes(1)
  })

  it('un refus du serveur remet l’objet à sa place', async () => {
    serveur({
      '/api/donjon/inventaire/deplacer': () => reponse(400, { detail: 'Case interdite.' }),
    })
    const { wrapper, donjon } = monter({ objets: [objet('t1')], matieres: {}, cases: { t1: 0 } })
    await caseN(wrapper, 0).trigger('keydown', { key: 'Enter' })
    await caseN(wrapper, 0).trigger('keydown', { key: 'ArrowRight' })
    await caseN(wrapper, 1).trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(donjon.inventaire.cases).toEqual({ t1: 0 })
    expect(wrapper.text()).toContain('Case interdite.')
  })

  it('jeter demande confirmation et refuse un objet porté', async () => {
    const appels = serveur({
      '/api/donjon/inventaire/jeter': () =>
        reponse(200, { inventaire: { objets: [objet('t1')], matieres: {} } }),
    })
    const { wrapper } = monter(
      { objets: [objet('t1'), objet('v1', { nom: 'Vieux gilet' })], matieres: {} },
      { torse: 't1' },
    )
    await caseN(wrapper, 0).trigger('keydown', { key: 'Delete' })
    expect(wrapper.text()).toContain('Retire cet objet avant de le jeter.')
    await caseN(wrapper, 1).trigger('keydown', { key: 'Delete' })
    expect(wrapper.text()).toContain('Jeter Vieux gilet pour de bon ?')
    expect(appels).toHaveLength(0)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Jeter')!
      .trigger('click')
    await flushPromises()
    expect(appels).toContainEqual(['/api/donjon/inventaire/jeter', { cle: 'v1' }])
  })

  it('glisser le parchemin d’identification sur un objet inconnu l’identifie', async () => {
    const appels = serveur({
      '/api/donjon/inventaire/identifier': () =>
        reponse(200, { objet: objet('x1'), inventaire: { objets: [objet('x1')], matieres: {} } }),
    })
    const { wrapper } = monter({
      objets: [objet('x1', { identifie: false })],
      matieres: { parchemin_identification: 1 },
    })
    const cible = caseN(wrapper, 0).element
    document.elementFromPoint = vi.fn(() => cible)
    await caseN(wrapper, 1).trigger('pointerdown', { button: 0, clientX: 10, clientY: 10 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 80, clientY: 10 }))
    await flushPromises()
    expect(wrapper.find('.sac-fantome').exists()).toBe(true)
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 80, clientY: 10 }))
    await flushPromises()
    expect(appels).toContainEqual(['/api/donjon/inventaire/identifier', { cle: 'x1' }])
  })

  it('glisser une armure sur le mauvais emplacement est refusé', async () => {
    const { wrapper, donjon } = monter({
      objets: [objet('g1', { emplacement: 'mains', nom: 'Gants' })],
      matieres: {},
    })
    const tete = wrapper.find('[data-cible="place:tete"]').element
    document.elementFromPoint = vi.fn(() => tete)
    await caseN(wrapper, 0).trigger('pointerdown', { button: 0, clientX: 0, clientY: 0 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50 }))
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 50, clientY: 50 }))
    await flushPromises()
    expect(donjon.profil!.equipement.tete).toBeUndefined()
    expect(wrapper.text()).toContain('ne va pas à l’emplacement tête')
  })
})

describe('SacGrille pendant un glisser', () => {
  it('grise les emplacements interdits et signale les objets à identifier', async () => {
    const { wrapper } = monter({
      objets: [
        objet('g1', { emplacement: 'mains', nom: 'Gants' }),
        objet('x1', { identifie: false }),
      ],
      matieres: { parchemin_identification: 1 },
    })
    document.elementFromPoint = vi.fn(() => null)
    await caseN(wrapper, 0).trigger('pointerdown', { button: 0, clientX: 0, clientY: 0 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 40, clientY: 0 }))
    await flushPromises()
    expect(wrapper.find('[data-cible="place:mains"]').classes()).toContain('sac-possible')
    expect(wrapper.find('[data-cible="place:tete"]').classes()).toContain('sac-interdit')
    expect(wrapper.find('[data-cible="corbeille"]').classes()).toContain('sac-possible')
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 40, clientY: 0 }))
    await flushPromises()
    expect(wrapper.find('.sac-interdit').exists()).toBe(false)

    await caseN(wrapper, 2).trigger('keydown', { key: 'Enter' })
    expect(caseN(wrapper, 1).classes()).toContain('sac-identifier')
    expect(caseN(wrapper, 0).classes()).not.toContain('sac-identifier')
    expect(wrapper.find('[data-cible="place:mains"]').classes()).toContain('sac-interdit')
  })

  it('un objet porté ne peut pas aller à la corbeille', async () => {
    const { wrapper } = monter({ objets: [objet('t1')], matieres: {} }, { torse: 't1' })
    await caseN(wrapper, 0).trigger('keydown', { key: 'Enter' })
    expect(wrapper.find('[data-cible="corbeille"]').classes()).toContain('sac-interdit')
  })

  it('le survol montre une infobulle avec l’écart face à l’objet porté', async () => {
    vi.useFakeTimers()
    const { wrapper } = monter(
      {
        objets: [
          objet('t1', { stats: { armure: 3 } }),
          objet('t2', { nom: 'Cuirasse', stats: { armure: 7 } }),
        ],
        matieres: {},
      },
      { torse: 't1' },
    )
    await caseN(wrapper, 1).trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    vi.advanceTimersByTime(300)
    await flushPromises()
    const bulle = wrapper.get('[role="tooltip"]')
    expect(bulle.text()).toContain('Cuirasse')
    expect(bulle.text()).toContain('7 armure')
    expect(bulle.text()).toContain('(+4)')
    await caseN(wrapper, 1).trigger('pointerleave')
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    vi.useRealTimers()
  })

  it('pas d’infobulle au doigt', async () => {
    vi.useFakeTimers()
    const { wrapper } = monter({ objets: [objet('t1')], matieres: {} })
    await caseN(wrapper, 0).trigger('pointerenter', { pointerType: 'touch' })
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    vi.useRealTimers()
  })
})

describe('SacGrille sac plein', () => {
  const plein = () => ({
    objets: Array.from({ length: 41 }, (_, i) => objet(`o${i}`, { nom: `Objet ${i}` })),
    matieres: { parchemin_identification: 1 },
  })

  it('montre les objets en trop comme des icônes, et on peut les glisser sur une case', async () => {
    const appels = serveur({
      '/api/donjon/inventaire/deplacer': (c) =>
        reponse(200, { inventaire: { ...plein(), cases: { [c.cle as string]: c.case } } }),
    })
    const { wrapper } = monter(plein())
    const enTrop = wrapper.findAll('[aria-label^="En attente"]')
    expect(enTrop.map((b) => b.attributes('aria-label'))).toEqual([
      'En attente, Objet 40',
      "En attente, Parchemin d'identification",
    ])
    expect(enTrop[1]!.find('svg').exists()).toBe(true)
    document.elementFromPoint = vi.fn(() => caseN(wrapper, 5).element)
    await enTrop[1]!.trigger('pointerdown', { button: 0, clientX: 0, clientY: 0 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 60, clientY: 0 }))
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 60, clientY: 0 }))
    await flushPromises()
    expect(appels).toContainEqual([
      '/api/donjon/inventaire/deplacer',
      { cle: 'm:parchemin_identification', case: 5 },
    ])
  })

  it('au clavier : Entrée sur un objet en trop le prend, Entrée sur une case le pose', async () => {
    const appels = serveur({
      '/api/donjon/inventaire/deplacer': () => reponse(200, { inventaire: plein() }),
    })
    const { wrapper } = monter(plein())
    await wrapper.find('[aria-label="En attente, Objet 40"]').trigger('keydown', { key: 'Enter' })
    expect(wrapper.text()).toContain('Objet 40 pris')
    await caseN(wrapper, 0).trigger('keydown', { key: 'ArrowRight' })
    await caseN(wrapper, 1).trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(appels).toContainEqual(['/api/donjon/inventaire/deplacer', { cle: 'o40', case: 1 }])
  })
})
