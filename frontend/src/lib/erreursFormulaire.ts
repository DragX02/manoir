import { ErreurApi } from './api'

// Erreurs à afficher dans un formulaire, par champ. La clé « general » regroupe celles qui ne
// concernent aucun champ en particulier (mauvais identifiants, serveur injoignable…).
export function erreursDe(e: unknown): Record<string, string[]> {
  if (e instanceof ErreurApi) return e.erreurs ?? { general: [e.message] }
  return { general: ['Le serveur ne répond pas.'] }
}
