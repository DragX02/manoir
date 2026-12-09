import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '@/App.vue'
import { simulerMouvementReduit } from '@/test/outils'

import { routes } from '..'

function creerRouteur() {
  return createRouter({ history: createMemoryHistory(), routes })
}

describe('routes', () => {
  // Protège : les routes demandées existent (accueil, connexion, inscription + pages provisoires).
  it('déclare l’accueil et les pages connexion, inscription, tarifs et mentions légales', () => {
    const chemins = routes.map((r) => r.path)
    expect(chemins).toEqual([
      '/',
      '/connexion',
      '/inscription',
      '/mot-de-passe-oublie',
      '/reinitialisation-mot-de-passe',
      '/dashboard',
      '/compte',
      '/tableau-admin',
      '/verification-email',
      '/tarifs',
      '/mentions-legales',
      '/test/themes',
      '/test/heros',
      '/intro',
      '/donjon/creation',
      '/donjon/personnages',
      '/donjon',
      '/donjon/partie/:id',
      '/partie/nouvelle',
      '/partie/:id',
    ])
  })

  // Protège : chaque page a un titre (la vue « bientôt disponible » l'affiche).
  it('donne un titre à chaque page', () => {
    for (const route of routes.filter((r) => r.path !== '/')) {
      expect(route.meta?.titre, route.path).toBeTruthy()
    }
  })

  it('a des noms de routes uniques', () => {
    const noms = routes.map((r) => r.name)
    expect(new Set(noms).size).toBe(noms.length)
  })
})

describe('App + routeur', () => {
  async function monterA(chemin: string) {
    simulerMouvementReduit(false)
    const routeur = creerRouteur()
    await routeur.push(chemin)
    await routeur.isReady()
    const wrapper = mount(App, {
      global: { plugins: [routeur, createPinia()] },
      attachTo: document.body,
    })
    await flushPromises()
    return { wrapper, routeur }
  }

  it('affiche la landing sur /', async () => {
    const { wrapper } = await monterA('/')
    expect(wrapper.find('h1').text()).toContain('Choisis ton thème')
    wrapper.unmount()
  })

  // Protège : chaque page de formulaire affiche son titre et son formulaire.
  it.each([
    ['/connexion', 'Connexion'],
    ['/inscription', 'Inscription'],
  ])('affiche la page %s', async (chemin, titre) => {
    const { wrapper } = await monterA(chemin)
    expect(wrapper.get('h1').text()).toBe(titre)
    expect(wrapper.find('form').exists()).toBe(true)
    wrapper.unmount()
  })

  // Protège : chaque page provisoire affiche son titre et « bientôt disponible », avec retour à l'accueil.
  it('affiche la page provisoire /tarifs', async () => {
    const { wrapper } = await monterA('/tarifs')
    expect(wrapper.get('h1').text()).toBe('Tarifs')
    expect(wrapper.text()).toContain('bientôt disponible')
    expect(wrapper.get('a[href="/"]').text()).toContain('Retour à l’accueil'.replace('’', "'"))
    wrapper.unmount()
  })

  it('affiche la page des informations légales sur /mentions-legales', async () => {
    const { wrapper } = await monterA('/mentions-legales')
    expect(wrapper.get('h1').text()).toBe('Mentions légales et confidentialité')
    expect(wrapper.text()).not.toContain('bientôt disponible')
    wrapper.unmount()
  })

  it('mène à /inscription quand on clique sur « Jouer » dans le hero', async () => {
    const { wrapper, routeur } = await monterA('/')
    const jouer = document.querySelector('main section a[href="/inscription"]') as HTMLElement
    expect(jouer.textContent?.trim()).toBe('Jouer')
    jouer.click()
    await flushPromises()
    expect(routeur.currentRoute.value.path).toBe('/inscription')
    wrapper.unmount()
  })
})
