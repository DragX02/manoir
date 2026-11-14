import type { VuePartie } from '@/enigmes/partie'

import { appelerApi } from './api'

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

export function listerTypesEnigmes() {
  return appelerApi<CategorieEnigmes[]>('/enigmes/types')
}

export function creerPartie(themeId: number, types: string[]) {
  return appelerApi<VuePartie>('/parties/', {
    methode: 'POST',
    corps: { theme_id: themeId, types },
  })
}
