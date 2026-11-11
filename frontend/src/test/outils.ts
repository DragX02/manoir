// Outils partagés par les tests (ce fichier ne contient aucun test).
import { mount, type MountingOptions } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { vi } from 'vitest'
import { nextTick, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import { routes } from '@/router'

// Monte un composant avec un vrai routeur (historique en mémoire), pour que les <RouterLink> fonctionnent.
export async function monterAvecRouteur(
  composant: Component,
  options: MountingOptions<unknown> = {},
  chemin = '/',
  // Prépare le store avant le montage (par exemple pour y mettre un joueur connecté).
  preparer?: (pinia: Pinia) => void,
) {
  const routeur = createRouter({ history: createMemoryHistory(), routes })
  await routeur.push(chemin)
  await routeur.isReady()

  const pinia = createPinia()
  preparer?.(pinia)
  const wrapper = mount(composant, {
    ...options,
    global: { ...options.global, plugins: [routeur, pinia, ...(options.global?.plugins ?? [])] },
  })
  return { wrapper, routeur, pinia }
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

// --- Faux serveur pour les tests qui appellent l'API ---

export function reponseJson(statut: number, corps?: unknown) {
  return new Response(corps === undefined ? null : JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  })
}

// Remplace `fetch` : chaque route est écrite « MÉTHODE /chemin ». Renvoie la liste des appels faits.
// À défaire dans le test avec `vi.unstubAllGlobals()`.
export function simulerServeur(routes: Record<string, () => Response>) {
  const appels: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const cle = `${init?.method ?? 'GET'} ${url}`
      appels.push(cle)
      if (url === '/api/auth/csrf') return reponseJson(200, { csrf_token: 'jeton' })
      const route = routes[cle]
      if (!route) throw new Error(`Route non simulée : ${cle}`)
      return route()
    }),
  )
  return appels
}
