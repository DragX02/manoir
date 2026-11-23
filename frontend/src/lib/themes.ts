import { appelerApi } from './api'

export type Effet = 'bougies' | 'brume' | 'givre'

export type Palette = {
  fond: string
  panneau: string
  sol: string
  sol2: string
  mur: string
  accent: string
  sur_accent: string
  lueur: string
  texte: string
}

export type Theme = {
  id: number
  nom: string
  accroche: string
  description: string
  ambiance: string
  lieux: string[]
  antagoniste: string
  palette: Palette
  effet: Effet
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
