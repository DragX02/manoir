import { appelerApi } from './api'

export type Palier = {
  code: string
  nom: string
  prix: string
  quota_jour: number
  cout_max_mois: string
  marge: string
}

export type Tarifs = {
  jours: number
  appels_mesures: number
  etages_mesures: number
  cout_appel: string
  cout_etage: string | null
  taux_usd_eur: string
  paliers: Palier[]
}

export const lireTarifs = () => appelerApi<Tarifs>('/tarifs')

const EUROS = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

const PETITS_EUROS = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 6,
})

export function euros(valeur: string | number) {
  const montant = Number(valeur)
  const petit = montant !== 0 && Math.abs(montant) < 0.01
  return (petit ? PETITS_EUROS : EUROS).format(montant)
}

export const prixMensuel = (palier: Palier) =>
  Number(palier.prix) === 0 ? 'Gratuit' : `${euros(palier.prix)} / mois`
