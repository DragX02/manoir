import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { reponseJson, simulerServeur } from '@/test/outils'

import { ajouterGardes, routes } from '..'

async function ouvrir(estAdmin: boolean | null) {
  setActivePinia(createPinia())
  simulerServeur({
    'GET /api/auth/moi': () =>
      estAdmin === null
        ? reponseJson(401, { detail: 'Non connecté.' })
        : reponseJson(200, { id: 1, pseudo: 'Léa', est_admin: estAdmin }),
  })
  const routeur = createRouter({ history: createMemoryHistory(), routes })
  ajouterGardes(routeur)
  await routeur.push('/tableau-admin')
  return routeur.currentRoute.value
}

afterEach(() => vi.unstubAllGlobals())

describe('garde de la page d’administration', () => {
  it('renvoie un visiteur vers la connexion en gardant la page demandée', async () => {
    const route = await ouvrir(null)
    expect(route.name).toBe('connexion')
    expect(route.query.redirection).toBe('/tableau-admin')
  })

  it('renvoie un joueur vers son tableau de bord', async () => {
    expect((await ouvrir(false)).path).toBe('/dashboard')
  })

  it('laisse entrer un administrateur', async () => {
    expect((await ouvrir(true)).path).toBe('/tableau-admin')
  })
})
