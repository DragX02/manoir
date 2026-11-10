import { appelerApi } from './api'

export type Theme = {
  id: number
  nom: string
  accroche: string
  description: string
  ambiance: string
  lieux: string[]
  antagoniste: string
  cree_le: string
}

export type ResultatTheme = {
  theme: Theme
  nouveau: boolean
}

export function listerThemes() {
  return appelerApi<Theme[]>('/themes/')
}

export function obtenirTheme(idee: string) {
  return appelerApi<ResultatTheme>('/themes/', { methode: 'POST', corps: { idee } })
}
