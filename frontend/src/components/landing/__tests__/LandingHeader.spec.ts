import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'

import { liensSections } from '@/data/navigation'
import { useSessionStore } from '@/stores/session'
import {
  cliquer,
  monterAvecRouteur,
  reponseJson,
  simulerMouvementReduit,
  simulerServeur,
  trouverBouton,
  trouverLien,
} from '@/test/outils'

import LandingHeader from '../LandingHeader.vue'

let wrapper: VueWrapper

async function monter() {
  const resultat = await monterAvecRouteur(LandingHeader, { attachTo: document.body })
  wrapper = resultat.wrapper as VueWrapper
  return wrapper
}

const boutonMenu = () => wrapper.get('button[aria-controls="menu-mobile"]')
const panneau = () => wrapper.get('#menu-mobile')

describe('LandingHeader', () => {
  beforeEach(() => simulerMouvementReduit(false))
  afterEach(() => {
    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  it('affiche un bouton « Jouer » vers /inscription et « Se connecter » vers /connexion', async () => {
    await monter()
    expect(trouverLien(wrapper.element, 'Jouer').getAttribute('href')).toBe('/inscription')
    expect(trouverLien(wrapper.element, 'Se connecter').getAttribute('href')).toBe('/connexion')
  })

  it('a un logo avec un texte alternatif, lien vers l’accueil', async () => {
    await monter()
    const logo = wrapper.get('img')
    expect(logo.attributes('alt')).toBeTruthy()
    expect(logo.element.closest('a')?.getAttribute('href')).toBe('/')
  })

  it('propose un lien d’ancre par section de navigation.ts', async () => {
    await monter()
    const nav = wrapper.get('nav[aria-label="Sections de la page"]')
    const hrefs = Array.from(nav.element.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(liensSections.map((l) => l.href))
  })

  it('démarre avec le menu mobile fermé', async () => {
    await monter()
    expect(boutonMenu().attributes('aria-expanded')).toBe('false')
    expect(boutonMenu().attributes('aria-label')).toBe('Ouvrir le menu')
    expect(panneau().isVisible()).toBe(false)
  })

  it('ouvre le menu au clic sur le bouton', async () => {
    await monter()
    await cliquer(boutonMenu().element as HTMLElement)
    expect(boutonMenu().attributes('aria-expanded')).toBe('true')
    expect(boutonMenu().attributes('aria-label')).toBe('Fermer le menu')
    expect(panneau().isVisible()).toBe(true)
  })

  it('referme le menu au second clic', async () => {
    await monter()
    await cliquer(boutonMenu().element as HTMLElement)
    await cliquer(boutonMenu().element as HTMLElement)
    expect(boutonMenu().attributes('aria-expanded')).toBe('false')
    expect(panneau().isVisible()).toBe(false)
  })

  it('referme le menu avec Échap et rend le focus au bouton', async () => {
    await monter()
    await cliquer(boutonMenu().element as HTMLElement)
    await wrapper.get('header').trigger('keydown', { key: 'Escape' })
    expect(panneau().isVisible()).toBe(false)
    expect(document.activeElement).toBe(boutonMenu().element)
  })

  it('referme le menu quand on clique sur un lien', async () => {
    await monter()
    await cliquer(boutonMenu().element as HTMLElement)
    const lien = panneau().get('a')
    await cliquer(lien.element as HTMLElement)
    expect(panneau().isVisible()).toBe(false)
  })

  it('ignore Échap quand le menu est fermé', async () => {
    await monter()
    ;(document.body.querySelector('a') as HTMLElement).focus()
    const avant = document.activeElement
    await wrapper.get('header').trigger('keydown', { key: 'Escape' })
    expect(document.activeElement).toBe(avant)
  })

  describe('quand le joueur est connecté', () => {
    async function monterConnecte() {
      const appels = simulerServeur({
        'POST /api/auth/connexion': () =>
          reponseJson(200, { id: 1, email: 'a@b.fr', pseudo: 'Léa', est_admin: false }),
        'POST /api/auth/deconnexion': () => reponseJson(204),
      })
      const resultat = await monterAvecRouteur(LandingHeader, { attachTo: document.body })
      wrapper = resultat.wrapper as VueWrapper
      await useSessionStore(resultat.pinia).seConnecter('a@b.fr', 'secret')
      await flushPromises()
      return { appels, routeur: resultat.routeur }
    }

    // Protège : un joueur connecté voit son pseudo, plus « Se connecter » ni « Jouer ».
    it('affiche le pseudo et « Se déconnecter » à la place de « Se connecter » et « Jouer »', async () => {
      await monterConnecte()
      expect(wrapper.text()).toContain('Léa')
      expect(() => trouverLien(wrapper.element, 'Se connecter')).toThrow()
      expect(() => trouverLien(wrapper.element, 'Jouer')).toThrow()
      expect(trouverBouton(wrapper.element, 'Se déconnecter')).toBeTruthy()
    })

    // Protège : « Se déconnecter » ferme la session et ramène à l'accueil.
    it('déconnecte le joueur et retourne à l’accueil', async () => {
      const { appels, routeur } = await monterConnecte()
      await routeur.push('/tarifs')
      trouverBouton(wrapper.element, 'Se déconnecter').click()
      await flushPromises()
      expect(appels).toContain('POST /api/auth/deconnexion')
      expect(routeur.currentRoute.value.path).toBe('/')
      expect(trouverLien(wrapper.element, 'Se connecter')).toBeTruthy()
    })
  })
})
