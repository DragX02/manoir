import { shallowReactive } from 'vue'

import { ErreurApi } from './api'

export type Source<T> = {
  donnees: T | null
  erreur: string
  enCours: boolean
  charger: () => Promise<void>
}

function messageDe(erreur: unknown) {
  if (!(erreur instanceof ErreurApi)) return 'Impossible de joindre le serveur.'
  if (erreur.statut === 401 || erreur.statut === 403) {
    return 'Ton accès administrateur n’est plus valide. Reconnecte-toi.'
  }
  return 'Le serveur n’a pas pu fournir ces données.'
}

export function useSource<T>(lire: () => Promise<T>) {
  let derniere = 0
  const source: Source<T> = shallowReactive<Source<T>>({
    donnees: null,
    erreur: '',
    enCours: false,
    async charger() {
      const demande = ++derniere
      source.enCours = true
      source.erreur = ''
      try {
        const donnees = await lire()
        if (demande === derniere) source.donnees = donnees
      } catch (erreur) {
        if (demande === derniere) {
          source.donnees = null
          source.erreur = messageDe(erreur)
        }
      } finally {
        if (demande === derniere) source.enCours = false
      }
    },
  })
  return source
}
