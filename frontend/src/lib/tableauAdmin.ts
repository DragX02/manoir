import { appelerApi } from './api'

export type Mesures = {
  appels: number
  erreurs: number
  taux_erreur: number
  jetons_entree: number
  jetons_sortie: number
  cout: string
}

export type Indicateurs = Mesures & {
  duree_moyenne_ms: number
}

export type CoutUnitaire = {
  generations: number
  generations_sans_cout: number
  cout_total: string
  cout_moyen: string | null
}

export type CategorieErreur = 'delai' | 'panne' | 'credit' | 'inexploitable' | 'format'

export type ErreursParCategorie = Record<CategorieErreur, number>

export type Resume = {
  jour: Indicateurs
  semaine: Indicateurs
  total: Indicateurs
  enigme: CoutUnitaire
  theme: CoutUnitaire
  erreurs_jour: ErreursParCategorie
  erreurs_semaine: ErreursParCategorie
}

export type CoutDuJour = {
  jour: string
  appels: number
  erreurs: number
  cout: string
}

export type Groupe = Mesures & {
  nom: string
}

export type Repartition = {
  jours: number
  usages: Groupe[]
  modeles: Groupe[]
}

export type ConsommationJoueur = {
  pseudo: string
  palier: string
  appels: number
  cout: string
  part_quota: number
}

export type Consommation = {
  quota: number
  quotas: Record<string, number>
  joueurs: ConsommationJoueur[]
}

export type Appel = {
  id: number
  cree_le: string
  usage: string
  modele: string
  jetons: number
  cout: string
  duree_ms: number
  succes: boolean
  erreur: string
}

export type DemandeBloquee = {
  id: number
  cree_le: string
  source: string
  raison: string
  pseudo: string | null
  texte: string
}

export type TypeEnStock = {
  type: string
  nom: string
  disponibles: number
}

export type Stock = {
  enigmes: TypeEnStock[]
  themes_visibles: number
  themes_masques: number
}

export type CategorieSimulee = '' | 'delai' | 'panne' | 'credit' | 'inexploitable'

export type Simulation = {
  panne_simulee: CategorieSimulee
  choix: { code: CategorieSimulee; nom: string }[]
}

function lire<T>(chemin: string) {
  return appelerApi<T>(`/tableau-admin/${chemin}`)
}

export const lireResume = () => lire<Resume>('resume')

export const lireCoutsParJour = () => lire<CoutDuJour[]>('couts-par-jour')

export const lireRepartition = () => lire<Repartition>('repartition')

export const lireConsommation = () => lire<Consommation>('joueurs')

export const lireAppels = (erreursSeulement = false) =>
  lire<Appel[]>(`appels?erreurs_seulement=${erreursSeulement}`)

export const lireDemandesBloquees = () => lire<DemandeBloquee[]>('demandes-bloquees')

export const lireStock = () => lire<Stock>('stock')

export const lireSimulation = () => lire<Simulation>('simulation')

export const changerSimulation = (panne: CategorieSimulee) =>
  appelerApi<Simulation>('/tableau-admin/simulation', {
    methode: 'PUT',
    corps: { panne_simulee: panne },
  })
