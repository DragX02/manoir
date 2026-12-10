import type {
  Asset,
  Histoire,
  Indice,
  Inventaire,
  ListePersonnages,
  NouvellePartie,
  Objet,
  Option,
  Personnage,
  Profil,
  ResultatButin,
  ResultatChoix,
  ResultatEnchant,
  ResultatSortie,
} from '@/donjon/types'

import type { Apparence } from '@/donjon/apparence'

import { appelerApi } from './api'

export type ProfilEnvoye = Omit<
  Profil,
  'id' | 'pseudo' | 'intro_vue' | 'niveau' | 'dans_niveau' | 'pour_niveau' | 'apparence' | 'origine'
>

export const listerPersonnages = () => appelerApi<ListePersonnages>('/donjon/personnages')

export const creerPersonnage = (
  pseudo: string,
  classe: string,
  apparence?: Apparence,
  origine?: string,
) =>
  appelerApi<Personnage>('/donjon/personnages', {
    methode: 'POST',
    corps: origine ? { pseudo, classe, apparence, origine } : { pseudo, classe, apparence },
  })

export const changerApparence = (id: number, apparence: Apparence) =>
  appelerApi<Personnage>(`/donjon/personnages/${id}/apparence`, {
    methode: 'PUT',
    corps: { apparence },
  })

export const choisirPersonnage = (id: number) =>
  appelerApi<Profil>(`/donjon/personnages/${id}/choisir`, { methode: 'POST' })

export const marquerIntroVue = (id: number) =>
  appelerApi<Personnage>(`/donjon/personnages/${id}/intro`, { methode: 'POST' })

export const supprimerPersonnage = (id: number) =>
  appelerApi<{ supprime: number }>(`/donjon/personnages/${id}`, { methode: 'DELETE' })

export const lireProfil = () => appelerApi<Profil>('/donjon/profil')

export const ecrireProfil = (profil: ProfilEnvoye) =>
  appelerApi<Profil>('/donjon/profil', { methode: 'PUT', corps: profil })

export const lireInventaire = () => appelerApi<Inventaire>('/donjon/inventaire')

export const enchanter = (objet_id: string) =>
  appelerApi<ResultatEnchant>('/donjon/inventaire/enchanter', {
    methode: 'POST',
    corps: { objet_id },
  })

export const fabriquerParchemin = (formule: string) =>
  appelerApi<{ inventaire: Inventaire }>('/donjon/inventaire/parchemins', {
    methode: 'POST',
    corps: { formule },
  })

export const boirePotion = (objet_id: string) =>
  appelerApi<{ potion: Objet; inventaire: Inventaire }>('/donjon/inventaire/potions', {
    methode: 'POST',
    corps: { objet_id },
  })

export type Revelation = { objet?: Objet; matiere?: string; inventaire: Inventaire }

export const identifierObjet = (cle: string) =>
  appelerApi<Revelation>('/donjon/inventaire/identifier', { methode: 'POST', corps: { cle } })

export const deplacerObjet = (cle: string, c: number) =>
  appelerApi<{ inventaire: Inventaire }>('/donjon/inventaire/deplacer', {
    methode: 'POST',
    corps: { cle, case: c },
  })

export const jeterObjet = (cle: string) =>
  appelerApi<{ inventaire: Inventaire }>('/donjon/inventaire/jeter', {
    methode: 'POST',
    corps: { cle },
  })

export const creerPartie = (theme: string, suiteDe?: string) =>
  appelerApi<NouvellePartie>('/donjon/parties', {
    methode: 'POST',
    corps: suiteDe ? { theme, suite_de: suiteDe } : { theme },
  })

export const assetMonstre = (partie: string, nom: string, taille: number) =>
  appelerApi<{ asset: Asset }>(`/donjon/parties/${partie}/monstres`, {
    methode: 'POST',
    corps: { nom, taille },
  })

export const demanderIndice = (partie: string, salle_id: string) =>
  appelerApi<Indice>(`/donjon/parties/${partie}/indices`, { methode: 'POST', corps: { salle_id } })

export const demanderButin = (
  partie: string,
  source: 'monstre' | 'sous_boss' | 'boss',
  niveau: number,
) =>
  appelerApi<ResultatButin>(`/donjon/parties/${partie}/butin`, {
    methode: 'POST',
    corps: { source, niveau },
  })

export const fouiller = (partie: string, x: number, y: number) =>
  appelerApi<{ vide: boolean; etoffe?: string }>(`/donjon/parties/${partie}/fouiller`, {
    methode: 'POST',
    corps: { x, y },
  })

export const sortir = (partie: string, corps: { reponse?: string; items?: string[] }) =>
  appelerApi<ResultatSortie>(`/donjon/parties/${partie}/sortie`, { methode: 'POST', corps })

export const choisirHistoire = (partie: string, salle_id: string, option: Option) =>
  appelerApi<ResultatChoix>(`/donjon/parties/${partie}/choix`, {
    methode: 'POST',
    corps: { salle_id, option },
  })

export const lireCampagne = () => appelerApi<{ campagne: Histoire | null }>('/donjon/campagne')

export const abandonner = (partie: string) =>
  appelerApi<{ statut: string }>(`/donjon/parties/${partie}/abandon`, { methode: 'POST' })
