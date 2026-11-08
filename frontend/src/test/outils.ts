// Outils partagés par les tests (ce fichier ne contient aucun test).
import { mount, type MountingOptions } from '@vue/test-utils'
import { nextTick, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import { routes } from '@/router'

// Monte un composant avec un vrai routeur (historique en mémoire), pour que les <RouterLink> fonctionnent.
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

// Simule le réglage « réduire les animations » du système (true) ou non (false).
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

// --- Aides pour chercher et cliquer, directement sur le DOM ---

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
