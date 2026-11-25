import { ref } from 'vue'

import { appelerApi, ErreurApi } from '@/lib/api'
import type { Effet, Palette } from '@/lib/themes'

export type VueEnigme = {
  id: string
  type: string
  nom_type: string
  famille: string
  niveau: number
  titre: string
  mise_en_scene: string
  noms: string[]
  donnees: Record<string, unknown>
  indices: string[]
  indices_restants: number
  points_possibles: number
}

export type VuePartie = {
  id: number
  theme: string
  palette: Palette
  effet: Effet
  points: number
  resolues: number
  niveau: number
  reussies_niveau: number
  par_niveau: number
  enigme: VueEnigme
}

export type Resultat = VuePartie & {
  correct: boolean
  message: string
  points_gagnes?: number
  niveau_monte?: boolean
}

export type Succes = { message: string; points: number; niveauMonte: boolean }

export type ReponseGuide = { reponse: string; competences: string[] }

export function demanderGuide(id: number | string, question: string) {
  return appelerApi<ReponseGuide>(`/parties/${id}/guide`, {
    methode: 'POST',
    corps: { question },
  })
}

export function chargerPartie(id: number | string) {
  return appelerApi<VuePartie>(`/parties/${id}`)
}

export function usePartie(id: number | string) {
  const partie = ref<VuePartie | null>(null)
  const suivante = ref<VuePartie | null>(null)
  const chargement = ref(false)
  const attenteIA = ref(false)
  const erreur = ref('')
  const statut = ref(0)
  const echec = ref(0)
  const succes = ref<Succes | null>(null)

  async function proteger<T>(action: () => Promise<T>) {
    chargement.value = true
    erreur.value = ''
    statut.value = 0
    try {
      return await action()
    } catch (e) {
      statut.value = e instanceof ErreurApi ? e.statut : 0
      erreur.value =
        e instanceof ErreurApi ? e.message : 'Le manoir ne répond plus. Réessaie dans un instant.'
      return null
    } finally {
      chargement.value = false
    }
  }

  async function reprendre() {
    const vue = await proteger(() => chargerPartie(id))
    if (vue) partie.value = vue
  }

  async function indice() {
    const vue = await proteger(() =>
      appelerApi<VuePartie>(`/parties/${id}/indice`, { methode: 'POST', corps: {} }),
    )
    if (vue) partie.value = vue
  }

  async function repondre(reponse: Record<string, unknown>) {
    const delai = setTimeout(() => (attenteIA.value = true), 400)
    const resultat = await proteger(() =>
      appelerApi<Resultat>(`/parties/${id}/reponse`, { methode: 'POST', corps: { reponse } }),
    )
    clearTimeout(delai)
    attenteIA.value = false
    if (!resultat || !partie.value) return
    if (!resultat.correct) {
      echec.value += 1
      return
    }
    succes.value = {
      message: resultat.message,
      points: resultat.points_gagnes ?? 0,
      niveauMonte: !!resultat.niveau_monte,
    }
    partie.value = {
      ...partie.value,
      points: resultat.points,
      resolues: resultat.resolues,
      niveau: resultat.niveau,
      reussies_niveau: resultat.reussies_niveau,
    }
    suivante.value = resultat
  }

  function continuer() {
    if (suivante.value) partie.value = suivante.value
    suivante.value = null
    succes.value = null
  }

  return {
    partie,
    chargement,
    attenteIA,
    erreur,
    statut,
    echec,
    succes,
    reprendre,
    indice,
    repondre,
    continuer,
  }
}
