import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cliquer, simulerMouvementReduit, trouverBouton } from '@/test/outils'

import DemoLeviers from '../DemoLeviers.vue'

let wrapper: VueWrapper

const racine = () => wrapper.element as HTMLElement
const levier = (n: number) => trouverBouton(racine(), `Levier ${n}`)
const texte = () => wrapper.text()

async function lancerEtAttendre() {
  await cliquer(trouverBouton(racine(), 'Générer une énigme'))
  await vi.advanceTimersByTimeAsync(5000)
}

beforeEach(() => {
  vi.useFakeTimers()
  simulerMouvementReduit(false)
  wrapper = mount(DemoLeviers)
})

afterEach(() => {
  wrapper.unmount()
  vi.useRealTimers()
})

describe('DemoLeviers', () => {
  it('annonce qu’il s’agit d’une démonstration fictive', () => {
    expect(texte()).toContain('Démonstration fictive')
    expect(texte()).toContain('le serveur qui vérifie ta réponse')
  })

  it('démarre sur un bouton « Générer une énigme », sans leviers', () => {
    expect(trouverBouton(racine(), 'Générer une énigme')).toBeTruthy()
    expect(wrapper.findAll('button[aria-label^="Levier"]')).toHaveLength(0)
  })

  it('désactive les leviers pendant l’écriture du texte', async () => {
    await cliquer(trouverBouton(racine(), 'Générer une énigme'))
    await vi.advanceTimersByTimeAsync(100)
    expect(levier(1).disabled).toBe(true)
    expect(trouverBouton(racine(), 'Vérifier').disabled).toBe(true)
  })

  it('écrit le texte progressivement puis active les 3 leviers', async () => {
    await cliquer(trouverBouton(racine(), 'Générer une énigme'))
    await vi.advanceTimersByTimeAsync(100)
    const partiel = wrapper.get('p.narration').text()
    expect(partiel.length).toBeGreaterThan(0)

    await vi.advanceTimersByTimeAsync(5000)
    const complet = wrapper.get('p.narration').text()
    expect(complet.length).toBeGreaterThan(partiel.length)
    expect(complet).toContain('le centre se tait')
    for (const n of [1, 2, 3]) expect(levier(n).disabled).toBe(false)
  })

  it('cache le texte animé aux lecteurs d’écran et fournit la version complète', async () => {
    await cliquer(trouverBouton(racine(), 'Générer une énigme'))
    expect(wrapper.get('p.narration').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('p.sr-only').text()).toContain('le centre se tait')
  })

  it('bascule un levier au clic et annonce son état', async () => {
    await lancerEtAttendre()
    expect(levier(1).getAttribute('aria-label')).toBe('Levier 1, baissé')
    await cliquer(levier(1))
    expect(levier(1).getAttribute('aria-label')).toBe('Levier 1, relevé')
  })

  it('refuse une mauvaise combinaison', async () => {
    await lancerEtAttendre()
    await cliquer(trouverBouton(racine(), 'Vérifier'))
    expect(texte()).toContain('la herse ne bouge pas')
    expect(texte()).not.toContain('La herse remonte')
  })

  it('accepte la bonne combinaison et affiche la victoire', async () => {
    await lancerEtAttendre()
    await cliquer(levier(1))
    await cliquer(levier(3))
    await cliquer(trouverBouton(racine(), 'Vérifier'))
    expect(texte()).toContain('La herse remonte')
    expect(texte()).toContain('sans indice')
  })

  it('efface le message d’échec quand on touche à un levier', async () => {
    await lancerEtAttendre()
    await cliquer(trouverBouton(racine(), 'Vérifier'))
    expect(texte()).toContain('ne bouge pas')
    await cliquer(levier(2))
    expect(texte()).not.toContain('ne bouge pas')
  })

  it('révèle les indices un par un, jusqu’à 3', async () => {
    await lancerEtAttendre()
    const indice = () => trouverBouton(racine(), 'Indice (')
    expect(indice().textContent).toContain('0/3')
    await cliquer(indice())
    await cliquer(indice())
    expect(wrapper.findAll('ol li')).toHaveLength(2)
    await cliquer(indice())
    expect(wrapper.findAll('ol li')).toHaveLength(3)
    expect(indice().disabled).toBe(true)
  })

  it('indique le nombre d’indices utilisés à la victoire', async () => {
    await lancerEtAttendre()
    await cliquer(trouverBouton(racine(), 'Indice ('))
    await cliquer(levier(1))
    await cliquer(levier(3))
    await cliquer(trouverBouton(racine(), 'Vérifier'))
    expect(texte()).toContain('avec 1 indice.')
  })

  it('recommence depuis le début après la victoire', async () => {
    await lancerEtAttendre()
    await cliquer(levier(1))
    await cliquer(levier(3))
    await cliquer(trouverBouton(racine(), 'Vérifier'))
    await cliquer(trouverBouton(racine(), 'Recommencer'))
    expect(trouverBouton(racine(), 'Générer une énigme')).toBeTruthy()
    expect(wrapper.findAll('button[aria-label^="Levier"]')).toHaveLength(0)
  })

  it('annonce les résultats dans une région aria-live', () => {
    wrapper.unmount()
    wrapper = mount(DemoLeviers)
    return cliquer(trouverBouton(racine(), 'Générer une énigme')).then(() => {
      const region = wrapper.get('[role="status"]')
      expect(region.attributes('aria-live')).toBe('polite')
    })
  })

  it('affiche tout le texte immédiatement si les animations sont réduites', async () => {
    simulerMouvementReduit(true)
    await cliquer(trouverBouton(racine(), 'Générer une énigme'))
    expect(wrapper.get('p.narration').text()).toContain('le centre se tait')
    expect(levier(1).disabled).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('arrête le minuteur quand le composant est détruit en cours d’écriture', async () => {
    await cliquer(trouverBouton(racine(), 'Générer une énigme'))
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    wrapper.unmount()
    expect(vi.getTimerCount()).toBe(0)
    wrapper = mount(DemoLeviers)
  })
})
