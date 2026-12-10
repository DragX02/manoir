import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ajouterGardes } from '@/router'
import { useSessionStore } from '@/stores/session'
import { monterAvecRouteur, trouverBouton } from '@/test/outils'

import PartieView from '../PartieView.vue'

const palette = {
  fond: '#090f0b',
  panneau: '#101a13',
  sol: '#1a2a1f',
  sol2: '#1f3124',
  mur: '#2f4a37',
  accent: '#7bbd47',
  sur_accent: '#0b1408',
  lueur: '#d4f07a',
  texte: '#e2ecd8',
}

const joueur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Joueur',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
}

function vue(changements: Record<string, unknown> = {}, enigme: Record<string, unknown> = {}) {
  return {
    id: 7,
    theme: 'Les Serres de la Veuve Pâle',
    palette,
    effet: 'brume',
    points: 0,
    resolues: 0,
    niveau: 1,
    reussies_niveau: 0,
    par_niveau: 4,
    ...changements,
    enigme: {
      id: '12',
      type: 'suite',
      nom_type: 'Suite logique',
      famille: 'logique',
      niveau: 1,
      titre: 'Les dalles numérotées',
      mise_en_scene: 'Le sol est pavé de dalles.',
      noms: [],
      donnees: { termes: [7, 10, 13, 16, 19] },
      indices: [],
      indices_restants: 3,
      points_possibles: 80,
      ...enigme,
    },
  }
}

function reponse(statut: number, corps: unknown) {
  return new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  })
}

function simulerServeur(routes: Record<string, (corps?: unknown) => Response>) {
  const corps: Record<string, unknown> = {}
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const cle = `${init?.method ?? 'GET'} ${url}`
      if (url === '/api/auth/csrf') return reponse(200, { csrf_token: 'jeton' })
      const route = routes[cle]
      if (!route) throw new Error(`Route non simulée : ${cle}`)
      corps[cle] = init?.body ? JSON.parse(init.body as string) : undefined
      return route(corps[cle])
    }),
  )
  return corps
}

async function monter() {
  const resultat = await monterAvecRouteur(
    PartieView,
    { attachTo: document.body },
    '/partie/7',
    (pinia) => {
      const session = useSessionStore(pinia)
      session.utilisateur = joueur
      session.chargee = true
    },
  )
  await flushPromises()
  return resultat
}

afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('PartieView', () => {
  it('affiche l’énigme courante avec la palette du thème', async () => {
    simulerServeur({ 'GET /api/parties/7': () => reponse(200, vue()) })
    const { wrapper } = await monter()
    expect(wrapper.find('h1').text()).toBe('Les Serres de la Veuve Pâle')
    expect(document.body.textContent).toContain('Les dalles numérotées')
    expect(document.body.textContent).toContain('80 points en jeu')
    expect(wrapper.find('main').attributes('style')).toContain('--p-accent: #7bbd47')
    wrapper.unmount()
  })

  it('affiche la mention « Contenu généré par une IA » avec son lien', async () => {
    simulerServeur({ 'GET /api/parties/7': () => reponse(200, vue()) })
    const { wrapper } = await monter()
    expect(wrapper.text()).toContain('Contenu généré par une IA')
    expect(wrapper.find('a[href="/mentions-legales#transparence-ia"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('révèle un indice', async () => {
    simulerServeur({
      'GET /api/parties/7': () => reponse(200, vue()),
      'POST /api/parties/7/indice': () =>
        reponse(
          200,
          vue({}, { indices: ['Ajoute trois.'], indices_restants: 2, points_possibles: 64 }),
        ),
    })
    const { wrapper } = await monter()
    trouverBouton(document.body, 'Indice').click()
    await flushPromises()
    expect(document.body.textContent).toContain('Ajoute trois.')
    expect(document.body.textContent).toContain('64 points en jeu')
    wrapper.unmount()
  })

  it('envoie la réponse puis passe à l’énigme suivante', async () => {
    const corps = simulerServeur({
      'GET /api/parties/7': () => reponse(200, vue()),
      'POST /api/parties/7/reponse': () =>
        reponse(200, {
          correct: true,
          message: 'La dalle s’enfonce.',
          points_gagnes: 80,
          niveau_monte: false,
          ...vue({ points: 80, resolues: 1, reussies_niveau: 1 }, { id: '13', titre: 'La suite' }),
        }),
    })
    const { wrapper } = await monter()
    const champ = document.querySelector('#suite-valeur') as HTMLInputElement
    champ.value = '22'
    champ.dispatchEvent(new Event('input'))
    await flushPromises()
    trouverBouton(document.body, 'Graver').click()
    await flushPromises()
    expect(corps['POST /api/parties/7/reponse']).toEqual({ reponse: { valeur: '22' } })
    expect(document.body.textContent).toContain('La dalle s’enfonce.')
    expect(document.body.textContent).toContain('+80 points')
    trouverBouton(document.body, 'Énigme suivante').click()
    await flushPromises()
    expect(document.body.textContent).toContain('La suite')
    expect(wrapper.find('.hud').text()).toContain('1/4')
    wrapper.unmount()
  })

  it('montre une attente animée selon le thème pendant que l’IA génère', async () => {
    let terminer: (r: Response) => void = () => {}
    simulerServeur({
      'GET /api/parties/7': () => reponse(200, vue()),
      'POST /api/parties/7/reponse': () =>
        new Promise<Response>((r) => (terminer = r)) as unknown as Response,
    })
    const { wrapper } = await monter()
    vi.useFakeTimers()
    const champ = document.querySelector('#suite-valeur') as HTMLInputElement
    champ.value = '22'
    champ.dispatchEvent(new Event('input'))
    await flushPromises()
    trouverBouton(document.body, 'Graver').click()
    await vi.advanceTimersByTimeAsync(500)
    expect(document.body.textContent).toContain('L’IA prépare l’énigme suivante…')
    expect(document.querySelector('.effet-brume')).not.toBeNull()
    terminer(
      reponse(200, {
        correct: true,
        message: 'La dalle s’enfonce.',
        points_gagnes: 80,
        niveau_monte: false,
        ...vue({ points: 80, resolues: 1, reussies_niveau: 1 }, { id: '13', titre: 'La suite' }),
      }),
    )
    await vi.advanceTimersByTimeAsync(10)
    vi.useRealTimers()
    await flushPromises()
    expect(document.body.textContent).not.toContain('L’IA prépare l’énigme suivante…')
    expect(document.body.textContent).toContain('La dalle s’enfonce.')
    wrapper.unmount()
  })

  it('signale une mauvaise réponse', async () => {
    simulerServeur({
      'GET /api/parties/7': () => reponse(200, vue()),
      'POST /api/parties/7/reponse': () =>
        reponse(200, { correct: false, message: 'Rien ne se passe.', ...vue() }),
    })
    const { wrapper } = await monter()
    const champ = document.querySelector('#suite-valeur') as HTMLInputElement
    champ.value = '99'
    champ.dispatchEvent(new Event('input'))
    await flushPromises()
    trouverBouton(document.body, 'Graver').click()
    await flushPromises()
    expect(document.body.textContent).toContain('Ce n’est pas la solution.')
    wrapper.unmount()
  })

  it('indique une partie introuvable', async () => {
    simulerServeur({ 'GET /api/parties/7': () => reponse(404, { detail: 'Not Found' }) })
    const { wrapper } = await monter()
    expect(wrapper.text()).toContain('n’existe pas ou elle est terminée')
    expect(wrapper.find('a[href="/partie/nouvelle"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('propose de se reconnecter sur la page /connexion', async () => {
    simulerServeur({
      'GET /api/parties/7': () => reponse(401, { detail: 'Unauthorized' }),
      'GET /api/auth/moi': () => reponse(401, { detail: 'Non connecté.' }),
    })
    const { wrapper } = await monter()
    expect(wrapper.find('a[href="/connexion?redirection=/partie/7"]').exists()).toBe(true)
    expect(wrapper.find('a[href^="/admin"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('mène à la connexion quand la session expire pendant la partie', async () => {
    simulerServeur({
      'GET /api/parties/7': () => reponse(200, vue()),
      'POST /api/parties/7/indice': () => reponse(401, { detail: 'Unauthorized' }),
      'GET /api/auth/moi': () => reponse(401, { detail: 'Non connecté.' }),
    })
    const { wrapper, routeur, pinia } = await monter()
    ajouterGardes(routeur)
    trouverBouton(document.body, 'Indice').click()
    await flushPromises()
    expect(useSessionStore(pinia).utilisateur).toBeNull()
    await wrapper.find('a[href="/connexion?redirection=/partie/7"]').trigger('click')
    await vi.waitFor(() => expect(routeur.currentRoute.value.name).toBe('connexion'))
    expect(routeur.currentRoute.value.query.redirection).toBe('/partie/7')
    wrapper.unmount()
  })
})
