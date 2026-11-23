<script setup lang="ts">
import { computed } from 'vue'

import type { Theme } from '@/lib/themes'

const props = defineProps<{ theme: Theme }>()

const tuiles = computed(() => {
  const liste = []
  for (let ligne = 0; ligne < 4; ligne++) {
    for (let colonne = 0; colonne < 10; colonne++) {
      const mur = ligne === 0 || colonne === 0 || colonne === 9
      const sol = (ligne + colonne) % 2 ? props.theme.palette.sol : props.theme.palette.sol2
      liste.push({ cle: `${ligne}-${colonne}`, mur, couleur: mur ? props.theme.palette.mur : sol })
    }
  }
  return liste
})

const nuancier = computed(() =>
  (['fond', 'sol', 'mur', 'accent', 'lueur', 'texte'] as const).map((nom) => ({
    nom,
    couleur: props.theme.palette[nom],
  })),
)
</script>

<template>
  <article
    class="flex flex-col overflow-hidden rounded-lg border border-(--p-mur) bg-(--p-panneau)"
  >
    <div class="relative grid h-36 grid-cols-10 overflow-hidden" aria-hidden="true">
      <div
        v-for="tuile in tuiles"
        :key="tuile.cle"
        class="h-11"
        :class="{ 'shadow-[inset_0_-8px_0_rgba(0,0,0,0.35)]': tuile.mur }"
        :style="{ background: tuile.couleur }"
      />
      <div
        class="absolute top-1/2 left-1/2 size-28 -translate-1/2 rounded-full bg-(--p-lueur) opacity-20 blur-2xl"
      />
      <div class="absolute inset-0 shadow-[inset_0_0_70px_24px_rgba(0,0,0,0.75)]" />
      <ul class="absolute bottom-3 left-3 flex gap-1.5">
        <li
          v-for="teinte in nuancier"
          :key="teinte.nom"
          :title="teinte.nom"
          class="size-4 rounded-sm border border-white/25"
          :style="{ background: teinte.couleur }"
        />
      </ul>
    </div>
    <div class="flex flex-col gap-2 p-5">
      <h2 class="font-serif text-2xl font-semibold">{{ theme.nom }}</h2>
      <p class="font-serif text-lg italic">{{ theme.accroche }}</p>
      <p class="text-sm opacity-85">
        Règne ici : <strong class="font-semibold">{{ theme.antagoniste }}</strong> · effet
        {{ theme.effet }}
      </p>
      <p class="text-xs opacity-70">Contenu généré par IA</p>
    </div>
  </article>
</template>
