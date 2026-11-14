import { appelerApi } from './api'
import type { Theme } from './themes'

export type TypeEnigme = {
  id: string
  nom: string
  description: string
}

export type CategorieEnigmes = {
  id: string
  nom: string
  types: TypeEnigme[]
}

export type Partie = {
  id: number
  theme: Theme
  types: string[]
  niveau: number
  reussites: number
  cree_le: string
}

export function listerTypesEnigmes() {
  return appelerApi<CategorieEnigmes[]>('/enigmes/types')
}

export function creerPartie(themeId: number, types: string[]) {
  return appelerApi<Partie>('/parties/', {
    methode: 'POST',
    corps: { theme_id: themeId, types },
  })
}
