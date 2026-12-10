import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore } from '@/stores/session'
import { monterAvecRouteur, trouverBouton } from '@/test/outils'

import NouvellePartieView from '../NouvellePartieView.vue'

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

const crypte = {
  id: 1,
  nom: 'La Crypte de la Comtesse Écarlate',
  accroche: 'Sous la chapelle, la comtesse attend.',
  description: 'Une crypte creusée sous une chapelle en ruine.',
  ambiance: 'Des gouttes tombent dans le noir.',
  lieux: ['Ossuaire', 'Chapelle effondrée', 'Caveau'],
  antagoniste: 'Comtesse Ysolde',
  palette: { ...palette, accent: '#b3122a' },
  effet: 'bougies',
  cree_le: '2026-11-10T19:00:00Z',
}

const serres = { ...crypte, id: 2, nom: 'Les Serres de la Veuve Pâle', palette, effet: 'brume' }

const categories = [
  {
    id: 'observation',
    nom: 'Visuelles et observation',
    types: [
      { id: 'objet_cache', nom: 'Objet caché', description: 'Un code gravé.' },
      { id: 'taquin', nom: 'Taquin', description: 'Un tableau découpé.' },
    ],
  },
  {
    id: 'logique',
    nom: 'Mathématiques et logique',
    types: [{ id: 'balance', nom: 'Balance', description: 'Équilibrer les plateaux.' }],
  },
]

const joueur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Joueur',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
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

function serveurNormal(autres: Record<string, (corps?: unknown) => Response> = {}) {
  return simulerServeur({
    'GET /api/enigmes/types': () => reponse(200, categories),
    'GET /api/themes/': () => reponse(200, [crypte, serres]),
    ...autres,
  })
}

async function monter() {
  const resultat = await monterAvecRouteur(NouvellePartieView, {}, '/partie/nouvelle', (pinia) => {
    useSessionStore(pinia).utilisateur = joueur
  })
  await flushPromises()
  return resultat
}

function cases(wrapper: Awaited<ReturnType<typeof monter>>['wrapper']) {
  return wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')
}

afterEach(() => vi.unstubAllGlobals())

describe('NouvellePartieView', () => {
  it('demande de se connecter quand l’API répond 401', async () => {
    simulerServeur({
      'GET /api/enigmes/types': () => reponse(200, categories),
      'GET /api/themes/': () => reponse(401, { detail: 'Unauthorized' }),
      'GET /api/auth/moi': () => reponse(401, { detail: 'Non connecté.' }),
    })
    const { wrapper, pinia } = await monter()
    expect(wrapper.text()).toContain('Il faut être connecté')
    expect(wrapper.find('a[href="/connexion?redirection=/partie/nouvelle"]').exists()).toBe(true)
    expect(wrapper.find('a[href^="/admin"]').exists()).toBe(false)
    expect(useSessionStore(pinia).utilisateur).toBeNull()
  })

  it('affiche la mention « Contenu généré par une IA » avec son lien', async () => {
    serveurNormal()
    const { wrapper } = await monter()
    expect(wrapper.text()).toContain('Contenu généré par une IA')
    expect(wrapper.find('a[href="/mentions-legales#transparence-ia"]').exists()).toBe(true)
  })

  it('coche tous les types et choisit le premier thème au départ', async () => {
    serveurNormal()
    const { wrapper } = await monter()
    expect(cases(wrapper).every((c) => c.element.checked)).toBe(true)
    expect(wrapper.find('h2').text()).toBe('La Crypte de la Comtesse Écarlate')
    expect(wrapper.text()).toContain('3 types d’énigmes sur 3')
    expect(wrapper.find('main').attributes('style')).toContain('--p-accent: #b3122a')
  })

  it('applique la palette du thème choisi', async () => {
    serveurNormal()
    const { wrapper } = await monter()
    trouverBouton(wrapper.element, 'Les Serres de la Veuve Pâle').click()
    await flushPromises()
    expect(wrapper.find('h2').text()).toBe('Les Serres de la Veuve Pâle')
    expect(wrapper.find('main').attributes('style')).toContain('--p-accent: #7bbd47')
    expect(wrapper.find('main').attributes('style')).toContain('--p-sur-accent: #0b1408')
  })

  it('décoche une catégorie entière puis bloque le lancement sans type', async () => {
    serveurNormal()
    const { wrapper } = await monter()
    trouverBouton(wrapper.element, 'tout décocher').click()
    await flushPromises()
    expect(wrapper.text()).toContain('1 type d’énigmes sur 3')
    expect(trouverBouton(wrapper.element, 'tout cocher')).toBeTruthy()
    await cases(wrapper)[2]!.setValue(false)
    expect(wrapper.text()).toContain('Coche au moins un type')
    expect(trouverBouton(wrapper.element, 'Lancer la partie').disabled).toBe(true)
  })

  it('crée la partie avec le thème et les types cochés', async () => {
    const corps = serveurNormal({
      'POST /api/parties/': () => reponse(201, { id: 7, theme: crypte.nom, niveau: 1 }),
      'GET /api/parties/7': () => reponse(404, { detail: 'Not Found' }),
    })
    const { wrapper, routeur } = await monter()
    await cases(wrapper)[1]!.setValue(false)
    trouverBouton(wrapper.element, 'Lancer la partie').click()
    await flushPromises()
    expect(corps['POST /api/parties/']).toEqual({ theme_id: 1, types: ['objet_cache', 'balance'] })
    await vi.waitFor(() => expect(routeur.currentRoute.value.path).toBe('/partie/7'))
  })

  it('génère un nouveau thème et le sélectionne', async () => {
    const nouveau = { ...serres, id: 3, nom: 'Le Bastion du Comte Givré' }
    const corps = serveurNormal({
      'POST /api/themes/': () => reponse(201, { theme: nouveau, nouveau: true }),
    })
    const { wrapper } = await monter()
    await wrapper.find('#idee').setValue('un bastion gelé')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(corps['POST /api/themes/']).toEqual({ idee: 'un bastion gelé' })
    expect(wrapper.find('h2').text()).toBe('Le Bastion du Comte Givré')
  })

  it('affiche l’erreur de l’IA', async () => {
    serveurNormal({
      'POST /api/themes/': () =>
        reponse(503, { detail: 'L’IA est indisponible.', categorie: 'panne' }),
    })
    const { wrapper } = await monter()
    trouverBouton(wrapper.element, 'Surprends-moi').click()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toBe('L’IA est indisponible.')
  })
})
