<script setup lang="ts">
import { computed } from 'vue'

import { Button } from '@/components/ui/button'
import {
  CHOIX,
  CURSEURS,
  CURSEURS_CORPS,
  CURSEURS_VISAGE,
  NOMS_CHOIX,
  NOMS_CURSEURS,
  apparenceAuHasard,
  couleursPour,
  type Apparence,
  type Choix,
  type Couleur,
  type Curseur,
} from '@/donjon/apparence'
import type { Classe } from '@/donjon/regles'

const props = defineProps<{ classe: Classe }>()
const apparence = defineModel<Apparence>({ required: true })

const onglet = defineModel<'corps' | 'visage' | 'tete'>('onglet', { default: 'corps' })
const ONGLETS = [
  ['corps', 'Corps'],
  ['visage', 'Visage'],
  ['tete', 'Cheveux et couleurs'],
] as const

const NOMS_COULEURS: Record<Couleur, string> = {
  peau: 'Peau',
  cheveux: 'Cheveux',
  yeux: 'Yeux',
  peinture: 'Peinture',
}
const NOMS_LISTES: Record<Choix, string> = {
  coiffure: 'Coiffure',
  barbe: 'Barbe',
  marque: 'Marque',
}

const PRESETS: { nom: string; valeurs: Partial<Apparence> }[] = [
  { nom: 'Svelte', valeurs: { carrure: 0.94, corpulence: -0.3, muscle: 0.1, taille: 1.03 } },
  { nom: 'Équilibré', valeurs: { carrure: 1, corpulence: 0, muscle: 0.3, taille: 1 } },
  { nom: 'Robuste', valeurs: { carrure: 1.06, corpulence: 0.4, muscle: 0.9, taille: 0.98 } },
]

const couleurs = computed(() => couleursPour(props.classe))
const curseurs = computed(() => (onglet.value === 'corps' ? CURSEURS_CORPS : CURSEURS_VISAGE))

function pas(nom: Curseur) {
  const [min, max] = CURSEURS[nom]
  return (max - min) / 40
}

function changerCurseur(nom: Curseur, valeur: string) {
  apparence.value = { ...apparence.value, [nom]: Number(valeur) }
}

function changerChoix(nom: Choix, valeur: string) {
  apparence.value = { ...apparence.value, [nom]: valeur }
}

function changerCouleur(nom: Couleur, valeur: string) {
  apparence.value = { ...apparence.value, couleurs: { ...apparence.value.couleurs, [nom]: valeur } }
}

function auHasard() {
  apparence.value = apparenceAuHasard(props.classe, Math.floor(Math.random() * 1e9))
}

function appliquer(valeurs: Partial<Apparence>) {
  apparence.value = { ...apparence.value, ...valeurs }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex flex-wrap gap-2" role="tablist" aria-label="Apparence">
        <button
          v-for="[id, nom] in ONGLETS"
          :key="id"
          type="button"
          role="tab"
          :aria-selected="onglet === id"
          class="rounded-md border px-3 py-1.5 text-sm"
          :class="onglet === id ? 'bg-accent font-semibold' : 'hover:bg-accent/50'"
          @click="onglet = id"
        >
          {{ nom }}
        </button>
      </div>
      <Button type="button" variant="outline" size="sm" class="ml-auto" @click="auHasard"
        >Au hasard</Button
      >
    </div>

    <div v-if="onglet !== 'tete'" class="flex flex-col gap-3">
      <div v-if="onglet === 'corps'" class="flex flex-wrap gap-2">
        <Button
          v-for="p in PRESETS"
          :key="p.nom"
          type="button"
          size="sm"
          variant="secondary"
          @click="appliquer(p.valeurs)"
          >{{ p.nom }}</Button
        >
      </div>
      <label
        v-for="nom in curseurs"
        :key="nom"
        class="grid grid-cols-[9rem_1fr] items-center gap-3 text-sm"
      >
        <span>{{ NOMS_CURSEURS[nom] }}</span>
        <input
          type="range"
          :min="CURSEURS[nom][0]"
          :max="CURSEURS[nom][1]"
          :step="pas(nom)"
          :value="apparence[nom]"
          :aria-label="NOMS_CURSEURS[nom]"
          class="w-full accent-current"
          @input="changerCurseur(nom, ($event.target as HTMLInputElement).value)"
        />
      </label>
    </div>

    <div v-else class="flex flex-col gap-4">
      <fieldset v-for="(valeurs, nom) in CHOIX" :key="nom" class="flex flex-col gap-2">
        <legend class="mb-1 text-sm">{{ NOMS_LISTES[nom] }}</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="v in valeurs"
            :key="v"
            type="button"
            class="rounded-md border px-2.5 py-1 text-sm"
            :class="
              apparence[nom] === v ? 'border-2 bg-accent font-semibold' : 'hover:bg-accent/50'
            "
            :aria-pressed="apparence[nom] === v"
            @click="changerChoix(nom, v)"
          >
            {{ NOMS_CHOIX[v] }}
          </button>
        </div>
      </fieldset>
      <fieldset v-for="(liste, nom) in couleurs" :key="nom" class="flex flex-col gap-2">
        <legend class="mb-1 text-sm">{{ NOMS_COULEURS[nom] }}</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="c in liste"
            :key="c"
            type="button"
            class="size-8 rounded-full border-2"
            :class="
              apparence.couleurs[nom] === c
                ? 'border-white ring-2 ring-white/60'
                : 'border-transparent'
            "
            :style="{ background: c }"
            :aria-label="`${NOMS_COULEURS[nom]} ${c}`"
            :aria-pressed="apparence.couleurs[nom] === c"
            @click="changerCouleur(nom, c)"
          />
        </div>
      </fieldset>
    </div>
  </div>
</template>
