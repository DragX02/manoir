import { mount, type MountingOptions } from '@vue/test-utils'
import { nextTick, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import { routes } from '@/router'

export async function monterAvecRouteur(
  composant: Component,
  options: MountingOptions<unknown> = {},
  chemin = '/',
) {
  const routeur = createRouter({ history: createMemoryHistory(), routes })
  await routeur.push(chemin)
  await routeur.isReady()

  const wrapper = mount(composant, {
    ...options,
    global: { ...options.global, plugins: [routeur, ...(options.global?.plugins ?? [])] },
  })
  return { wrapper, routeur }
}

export function simulerMouvementReduit(reduit: boolean) {
  window.matchMedia = ((requete: string) => ({
    matches: reduit && requete.includes('prefers-reduced-motion: reduce'),
    media: requete,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
    onchange: null,
  })) as unknown as typeof window.matchMedia
}

export function trouverBouton(racine: ParentNode, texte: string): HTMLButtonElement {
  const bouton = Array.from(racine.querySelectorAll('button')).find((b) =>
    (b.textContent ?? '').includes(texte),
  )
  if (!bouton) throw new Error(`Bouton introuvable : « ${texte} »`)
  return bouton
}

export function trouverLien(racine: ParentNode, texte: string): HTMLAnchorElement {
  const lien = Array.from(racine.querySelectorAll('a')).find((a) =>
    (a.textContent ?? '').trim().includes(texte),
  )
  if (!lien) throw new Error(`Lien introuvable : « ${texte} »`)
  return lien
}

export async function cliquer(element: HTMLElement) {
  element.click()
  await nextTick()
}
