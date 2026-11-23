import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { simulerMouvementReduit } from '@/test/outils'

import ApparitionAuDefilement from '../ApparitionAuDefilement.vue'

let rappel: IntersectionObserverCallback | undefined
const deconnecter = vi.fn()
const observer = vi.fn()

class FauxObservateur {
  constructor(callback: IntersectionObserverCallback) {
    rappel = callback
  }
  observe = observer
  disconnect = deconnecter
}

const monter = () => mount(ApparitionAuDefilement, { slots: { default: '<p>contenu</p>' } })

beforeEach(() => {
  rappel = undefined
  deconnecter.mockClear()
  observer.mockClear()
  simulerMouvementReduit(false)
  vi.stubGlobal('IntersectionObserver', FauxObservateur)
})

afterEach(() => vi.unstubAllGlobals())

describe('ApparitionAuDefilement', () => {
  it('garde le contenu dans le DOM tant que la section n’est pas à l’écran', () => {
    const wrapper = monter()
    expect(wrapper.text()).toContain('contenu')
    expect(wrapper.classes()).toContain('opacity-0')
  })

  it('devient visible quand elle entre à l’écran, puis arrête d’observer', async () => {
    const wrapper = monter()
    rappel?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('opacity-100')
    expect(deconnecter).toHaveBeenCalled()
  })

  it('reste masquée si elle n’intersecte pas l’écran', async () => {
    const wrapper = monter()
    rappel?.([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver)
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('opacity-0')
  })

  it('affiche tout de suite si les animations sont réduites', async () => {
    simulerMouvementReduit(true)
    const wrapper = monter()
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('opacity-100')
    expect(observer).not.toHaveBeenCalled()
  })

  it('affiche tout de suite si le navigateur ne gère pas IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    Reflect.deleteProperty(window, 'IntersectionObserver')
    const wrapper = monter()
    await wrapper.vm.$nextTick()
    expect(wrapper.classes()).toContain('opacity-100')
  })

  it('arrête d’observer quand le composant est détruit', () => {
    const wrapper = monter()
    wrapper.unmount()
    expect(deconnecter).toHaveBeenCalled()
  })
})
