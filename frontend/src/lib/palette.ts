import type { Palette } from './themes'

export const PALETTE_DEFAUT: Palette = {
  fond: '#120809',
  panneau: '#1c0f10',
  sol: '#2b1517',
  sol2: '#331a1c',
  mur: '#5a2328',
  accent: '#b3122a',
  sur_accent: '#fbefe6',
  lueur: '#f0a64a',
  texte: '#ecdfcc',
}

export function variablesPalette(palette: Palette) {
  return Object.fromEntries(
    Object.entries(palette).map(([nom, couleur]) => [`--p-${nom.replace('_', '-')}`, couleur]),
  )
}
