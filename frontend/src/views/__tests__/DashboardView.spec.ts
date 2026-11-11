import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useSessionStore, type Utilisateur } from '@/stores/session'
import { monterAvecRouteur, reponseJson, simulerServeur, trouverBouton } from '@/test/outils'

import DashboardView from '../DashboardView.vue'

const joueur: Utilisateur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Léa',
  est_admin: false,
  inscrit_le: '2026-11-10T19:00:00Z',
}

async function monter(utilisateur: Utilisateur | null = joueur) {
  const { wrapper, routeur, pinia } = await monterAvecRouteur(DashboardView, {}, '/dashboard')
  useSessionStore(pinia).utilisateur = utilisateur
  await flushPromises()
  return { wrapper, routeur }
}

afterEach(() => vi.unstubAllGlobals())

describe('DashboardView', () => {
  // Protège : le joueur est accueilli par son pseudo.
  it('souhaite la bienvenue au joueur', async () => {
    const { wrapper } = await monter()
    expect(wrapper.get('h1').text()).toBe('Bienvenue, Léa')
  })

  // Protège : les informations du compte sont toutes là, la date en français.
  it('affiche pseudo, e-mail et date d’inscription', async () => {
    const { wrapper } = await monter()
    const compte = wrapper.get('dl').text()
    expect(compte).toContain('Léa')
    expect(compte).toContain('joueur@example.com')
    expect(compte).toContain('10 novembre 2026')
  })

  // Protège : le badge « Administrateur » n'apparaît que pour les admins.
  it('indique le rôle administrateur seulement pour un admin', async () => {
    const simple = await monter()
    expect(simple.wrapper.text()).not.toContain('Administrateur')
    simple.wrapper.unmount()
    const admin = await monter({ ...joueur, est_admin: true })
    expect(admin.wrapper.text()).toContain('Administrateur')
  })

  // Protège : le jeu n'existe pas encore, le bouton ne doit pas laisser croire le contraire.
  it('affiche un bouton « Jouer » désactivé', async () => {
    const { wrapper } = await monter()
    expect(trouverBouton(wrapper.element, 'Jouer').disabled).toBe(true)
    expect(wrapper.text()).toContain('bientôt')
  })

  it('ne montre rien tant qu’aucun joueur n’est connecté', async () => {
    const { wrapper } = await monter(null)
    expect(wrapper.find('main').exists()).toBe(false)
  })

  // Protège : « Se déconnecter » ferme la session et ramène à l'accueil.
  it('déconnecte le joueur et retourne à l’accueil', async () => {
    const appels = simulerServeur({ 'POST /api/auth/deconnexion': () => reponseJson(204) })
    const { wrapper, routeur } = await monter()
    trouverBouton(wrapper.element, 'Se déconnecter').click()
    await flushPromises()
    expect(appels).toContain('POST /api/auth/deconnexion')
    expect(routeur.currentRoute.value.path).toBe('/')
  })

  // Protège : même si le serveur ne répond pas, on quitte le tableau de bord.
  it('retourne à l’accueil même si la déconnexion échoue', async () => {
    const { wrapper, routeur } = await monter()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('réseau')))
    trouverBouton(wrapper.element, 'Se déconnecter').click()
    await flushPromises()
    expect(routeur.currentRoute.value.path).toBe('/')
  })
})
