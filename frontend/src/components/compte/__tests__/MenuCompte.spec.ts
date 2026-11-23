import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore, type Utilisateur } from '@/stores/session'
import { monterAvecRouteur, reponseJson, simulerServeur } from '@/test/outils'

import MenuCompte from '../MenuCompte.vue'

const joueur: Utilisateur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Léa',
  est_admin: false,
  email_verifie: true,
  inscrit_le: '2026-11-10T19:00:00Z',
}

let wrapper: VueWrapper

async function monter(chemin = '/dashboard') {
  // attachTo : le menu s'ouvre dans le document (téléporté dans <body>), comme dans un navigateur.
  const resultat = await monterAvecRouteur(MenuCompte, { attachTo: document.body }, chemin)
  wrapper = resultat.wrapper as VueWrapper
  useSessionStore(resultat.pinia).utilisateur = joueur
  await flushPromises()
  return resultat.routeur
}

const declencheur = () => wrapper.get('button[aria-haspopup="menu"]')
const elements = () => Array.from(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'))

async function ouvrir() {
  await declencheur().trigger('keydown', { key: 'Enter' })
  await flushPromises()
}

afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('MenuCompte', () => {
  // Protège : fermé au départ, le bouton l'annonce aux lecteurs d'écran.
  it('est fermé au départ et annonce son état', async () => {
    await monter()
    expect(declencheur().attributes('aria-expanded')).toBe('false')
    expect(elements()).toHaveLength(0)
  })

  // Protège : le bouton affiche le pseudo, et ouvre le menu avec les deux entrées demandées.
  it('s’ouvre avec « Mon compte » et « Se déconnecter »', async () => {
    await monter()
    expect(declencheur().text()).toContain('Léa')
    await ouvrir()
    expect(declencheur().attributes('aria-expanded')).toBe('true')
    expect(elements().map((e) => e.textContent?.trim())).toEqual(['Mon compte', 'Se déconnecter'])
  })

  // Protège : « Mon compte » est un vrai lien vers la page du compte.
  it('mène à la page /compte', async () => {
    await monter()
    await ouvrir()
    expect(elements()[0]!.getAttribute('href')).toBe('/compte')
  })

  // Protège : « Se déconnecter » ferme la session côté serveur et ramène à l'accueil.
  it('déconnecte le joueur et retourne à l’accueil', async () => {
    const appels = simulerServeur({ 'POST /api/auth/deconnexion': () => reponseJson(204) })
    const routeur = await monter()
    await ouvrir()
    elements()[1]!.click()
    await flushPromises()
    expect(appels).toContain('POST /api/auth/deconnexion')
    expect(useSessionStore().utilisateur).toBeNull()
    expect(routeur.currentRoute.value.path).toBe('/')
  })

  // Protège : même si le serveur ne répond pas, on quitte la page réservée.
  it('retourne à l’accueil même si la déconnexion échoue', async () => {
    const routeur = await monter()
    await ouvrir()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    elements()[1]!.click()
    await flushPromises()
    expect(routeur.currentRoute.value.path).toBe('/')
  })

  // Protège : Échap referme le menu au clavier.
  it('se referme avec Échap', async () => {
    await monter()
    await ouvrir()
    document.body
      .querySelector('[role="menu"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(elements()).toHaveLength(0)
  })

  it('ne s’affiche pas quand personne n’est connecté', async () => {
    await monter()
    useSessionStore().utilisateur = null
    await flushPromises()
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
