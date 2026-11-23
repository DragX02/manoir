// Page où aller après une connexion ou une inscription : celle demandée dans `?redirection=`,
// sinon le tableau de bord. Seuls les chemins du site sont acceptés (« //autre.site » ou une URL
// complète enverraient le joueur ailleurs).
export const PAGE_DU_JOUEUR = '/dashboard'

export function destinationApresConnexion(valeur: unknown) {
  if (typeof valeur !== 'string') return PAGE_DU_JOUEUR
  if (!valeur.startsWith('/') || valeur.startsWith('//') || valeur.includes('\\')) {
    return PAGE_DU_JOUEUR
  }
  return valeur
}
