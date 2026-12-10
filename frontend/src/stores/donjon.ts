import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { normaliserApparence } from '@/donjon/apparence'
import { calculerStats } from '@/donjon/combat'
import { EMPLACEMENTS, tenueDepuis, type Emplacement } from '@/donjon/tenue'
import { CLASSES, POINTS_PAR_NIVEAU, niveauPour, type Classe } from '@/donjon/regles'
import type { Inventaire, NouvellePartie, Objet, Profil } from '@/donjon/types'
import { ErreurApi } from '@/lib/api'
import { ecrireProfil, lireInventaire, lireProfil } from '@/lib/donjon'

export const useDonjonStore = defineStore('donjon', () => {
  const profil = ref<Profil | null>(null)
  const inventaire = ref<Inventaire>({ objets: [], matieres: {} })
  const partie = ref<NouvellePartie | null>(null)
  const chargement = ref(false)
  const erreur = ref('')
  const sansPersonnage = ref(false)

  const objet = (id: string | undefined, type: Objet['type']) =>
    inventaire.value.objets.find((o) => o.id === id && o.type === type) ?? null

  const arme = computed(() => objet(profil.value?.equipement.arme, 'arme'))
  const armures = computed(
    () =>
      Object.fromEntries(
        EMPLACEMENTS.map((e) => [e, objet(profil.value?.equipement[e], 'armure')]),
      ) as Record<Emplacement, Objet | null>,
  )
  const stats = computed(() =>
    profil.value ? calculerStats(profil.value, arme.value, Object.values(armures.value)) : null,
  )
  const tenue = computed(() => tenueDepuis(armures.value, arme.value))
  const apparence = computed(() =>
    profil.value
      ? normaliserApparence(profil.value.classe, profil.value.apparence, profil.value.id)
      : null,
  )
  const pointsStats = computed(() => {
    if (!profil.value) return 0
    const depenses = Object.values(profil.value.stats).reduce((a, v) => a + (v ?? 0), 0)
    return profil.value.niveau * POINTS_PAR_NIVEAU - depenses
  })
  const pointsCompetences = computed(() => {
    if (!profil.value) return 0
    const depenses = Object.values(profil.value.competences).reduce((a, v) => a + v - 1, 0)
    return profil.value.niveau - depenses
  })
  const buvable = (sorte: string) => (o: Objet) =>
    o.type === 'potion' && o.sorte === sorte && o.identifie !== false
  const potions = computed(() => ({
    vie: inventaire.value.objets.filter(buvable('vie')),
    mana: inventaire.value.objets.filter(buvable('mana')),
    attaque: inventaire.value.objets.filter(buvable('attaque')),
  }))

  async function charger() {
    chargement.value = true
    erreur.value = ''
    sansPersonnage.value = false
    try {
      profil.value = await lireProfil()
      inventaire.value = await lireInventaire()
    } catch (e) {
      if (e instanceof ErreurApi && e.categorie === 'personnage') {
        sansPersonnage.value = true
        profil.value = null
        return
      }
      erreur.value = e instanceof Error ? e.message : 'Erreur inattendue.'
    } finally {
      chargement.value = false
    }
  }

  async function sauver() {
    if (!profil.value) return
    const p = profil.value
    profil.value = await ecrireProfil({
      classe: p.classe,
      experience: p.experience,
      stats: p.stats,
      competences: p.competences,
      equipement: p.equipement,
      potions_auto: p.potions_auto,
    })
  }

  function gagnerExperience(gain: number) {
    if (!profil.value) return false
    const avant = profil.value.niveau
    profil.value.experience += gain
    const progression = niveauPour(profil.value.experience)
    profil.value.niveau = progression.niveau
    profil.value.dans_niveau = progression.dansNiveau
    profil.value.pour_niveau = progression.pourNiveau
    return progression.niveau > avant
  }

  function oublier() {
    profil.value = null
    inventaire.value = { objets: [], matieres: {} }
    partie.value = null
  }

  function changerClasse(classe: Classe) {
    if (!profil.value || profil.value.classe === classe) return
    profil.value.classe = classe
    profil.value.stats = {}
    profil.value.competences = Object.fromEntries(CLASSES[classe].sorts.map((s) => [s.id, 1]))
  }

  return {
    profil,
    inventaire,
    partie,
    chargement,
    erreur,
    sansPersonnage,
    arme,
    armures,
    tenue,
    apparence,
    stats,
    pointsStats,
    pointsCompetences,
    potions,
    charger,
    sauver,
    gagnerExperience,
    changerClasse,
    oublier,
  }
})
