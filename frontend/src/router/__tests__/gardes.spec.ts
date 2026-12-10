import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { reponseJson, simulerServeur } from '@/test/outils'

import { ajouterGardes, routes } from '..'

const joueur = {
  id: 1,
  email: 'joueur@example.com',
  pseudo: 'Joueur',
  est_admin: false,
  inscrit_le: '2026-11-10T19:00:00Z',
}

// Un routeur en mémoire avec les vraies routes et les vraies gardes ; `connecte` dit ce que répond le serveur.
function creerRouteur(connecte: boolean) {
  setActivePinia(createPinia())
  const appels = simulerServeur({
    'GET /api/auth/moi': () =>
      connecte ? reponseJson(200, joueur) : reponseJson(401, { detail: 'Non connecté.' }),
  })
  const routeur = createRouter({ history: createMemoryHistory(), routes })
  ajouterGardes(routeur)
  return { routeur, appels }
}

beforeEach(() => vi.unstubAllGlobals())
afterEach(() => vi.unstubAllGlobals())

describe('gardes du routeur', () => {
  // Protège : le tableau de bord n'est pas accessible sans compte, et on y revient après la connexion.
  it.each(['/dashboard', '/compte', '/partie/nouvelle', '/partie/7'])(
    'renvoie un visiteur de %s vers la connexion, en gardant la page demandée',
    async (chemin) => {
      const { routeur } = creerRouteur(false)
      await routeur.push(chemin)
      expect(routeur.currentRoute.value.name).toBe('connexion')
      expect(routeur.currentRoute.value.query.redirection).toBe(chemin)
    },
  )

  it.each(['/dashboard', '/compte', '/partie/nouvelle', '/partie/7'])(
    'laisse un joueur connecté ouvrir %s',
    async (chemin) => {
      const { routeur } = creerRouteur(true)
      await routeur.push(chemin)
      expect(routeur.currentRoute.value.path).toBe(chemin)
    },
  )

  // Protège : un joueur connecté n'a plus à voir la landing ni les formulaires d'accès.
  it.each(['/', '/connexion', '/inscription', '/mot-de-passe-oublie'])(
    'renvoie un joueur connecté de %s vers son tableau de bord',
    async (chemin) => {
      const { routeur } = creerRouteur(true)
      await routeur.push(chemin)
      expect(routeur.currentRoute.value.path).toBe('/dashboard')
    },
  )

  // Protège : un visiteur garde l'accès à l'accueil, aux formulaires et aux pages publiques.
  it.each([
    '/',
    '/connexion',
    '/inscription',
    '/mot-de-passe-oublie',
    '/reinitialisation-mot-de-passe',
    '/tarifs',
    '/mentions-legales',
  ])('laisse un visiteur ouvrir %s', async (chemin) => {
    const { routeur } = creerRouteur(false)
    await routeur.push(chemin)
    expect(routeur.currentRoute.value.path).toBe(chemin)
  })

  // Protège : les pages publiques restent ouvertes à un joueur connecté.
  it('laisse un joueur connecté ouvrir les tarifs', async () => {
    const { routeur } = creerRouteur(true)
    await routeur.push('/tarifs')
    expect(routeur.currentRoute.value.path).toBe('/tarifs')
  })

  // Protège : on ne redemande pas « qui suis-je ? » à chaque changement de page.
  it('n’interroge le serveur qu’une fois', async () => {
    const { routeur, appels } = creerRouteur(true)
    await routeur.push('/dashboard')
    await routeur.push('/tarifs')
    await routeur.push('/dashboard')
    expect(appels.filter((a) => a === 'GET /api/auth/moi')).toHaveLength(1)
  })
})
