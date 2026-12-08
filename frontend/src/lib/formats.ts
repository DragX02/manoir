function monnaie(minimumFractionDigits: number) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits,
    maximumFractionDigits: 6,
  })
}

const DOLLARS = monnaie(2)

const PETITS_DOLLARS = monnaie(6)

const NOMBRE = new Intl.NumberFormat('fr-FR')

const POURCENT = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 })

const ERREURS: Record<string, string> = {
  delai: 'Délai dépassé',
  panne: 'Panne',
  credit: 'Crédit fournisseur',
  rejet: 'Réponse rejetée',
  coupee: 'Réponse coupée',
  inexploitable: 'Inexploitable',
  format: 'Format refusé',
}

const LIBELLES: Record<string, string> = {
  enigme: 'Énigme',
  theme: 'Thème',
  guide: 'Guide',
  guide_tri: 'Tri du guide',
  injection: 'Injection',
  triche: 'Triche',
  hors_sujet: 'Hors sujet',
  rafale: 'Rafale de demandes',
}

export const libelle = (code: string) => LIBELLES[code] ?? code

export function dollars(valeur: string | number) {
  const montant = Number(valeur)
  const petit = montant !== 0 && Math.abs(montant) < 1
  return (petit ? PETITS_DOLLARS : DOLLARS).format(montant)
}

export const nombre = (valeur: number) => NOMBRE.format(valeur)

export const pourcent = (valeur: number) => POURCENT.format(valeur)

export const duree = (millisecondes: number) =>
  millisecondes < 1000 ? `${millisecondes} ms` : `${NOMBRE.format(millisecondes / 1000)} s`

export const dateHeure = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })

export function dateDuJour(jour: string) {
  const [annee, mois, quantieme] = jour.split('-').map(Number)
  return new Date(annee!, mois! - 1, quantieme).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
  })
}

export const nomErreur = (erreur: string) => ERREURS[erreur] ?? erreur

export function projeter(coutMoyen: string | null, quantite: number | string) {
  const entier = Math.floor(Number(quantite))
  if (coutMoyen === null || !Number.isFinite(entier) || entier < 0) return null
  return Number(coutMoyen) * entier
}
