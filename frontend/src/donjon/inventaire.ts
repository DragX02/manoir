import { ranger } from './sac'
import type { Inventaire, ResultatButin } from './types'

export function ajouterButin(inventaire: Inventaire, butin: ResultatButin['butin']): Inventaire {
  const objets = [...inventaire.objets]
  const matieres = { ...inventaire.matieres }
  for (const gagne of butin) {
    if (gagne.type === 'materiau')
      matieres[gagne.matiere] = (matieres[gagne.matiere] ?? 0) + gagne.quantite
    else if (!objets.some((o) => o.id === gagne.id)) objets.push(gagne)
  }
  return ranger({ ...inventaire, objets, matieres })
}
