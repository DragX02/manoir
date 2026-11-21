import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '@/App.vue'
import { simulerMouvementReduit } from '@/test/outils'

import { routes } from '..'

function creerRouteur() {
  return createRouter({ history: createMemoryHistory(), routes })
}

describe('routes', () => {
  it('déclare l’accueil et les pages connexion, inscription, tarifs et mentions légales', () => {
    const chemins = routes.map((r) => r.path)
    expect(chemins).toEqual([
      '/',
      '/connexion',
      '/inscription',
      '/tarifs',
      '/mentions-legales',
      '/test/themes',
      '/partie/nouvelle',
      '/partie/:id',
    ])
  })

  it('donne un titre à chaque page provisoire', () => {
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
    const wrapper = mount(App, { global: { plugins: [routeur] }, attachTo: document.body })
    await flushPromises()
    return { wrapper, routeur }
  }

  it('affiche la landing sur /', async () => {
    const { wrapper } = await monterA('/')
    expect(wrapper.find('h1').text()).toContain('Choisis ton thème')
    wrapper.unmount()
  })

  it.each([
    ['/connexion', 'Connexion'],
    ['/inscription', 'Inscription'],
    ['/tarifs', 'Tarifs'],
    ['/mentions-legales', 'Mentions légales'],
  ])('affiche la page provisoire %s', async (chemin, titre) => {
    const { wrapper } = await monterA(chemin)
    expect(wrapper.get('h1').text()).toBe(titre)
    expect(wrapper.text()).toContain('bientôt disponible')
    expect(wrapper.get('a[href="/"]').text()).toContain('Retour à l’accueil'.replace('’', "'"))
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
