<script setup lang="ts">
import { computed, ref, useId } from 'vue'

import { dollars, nombre, projeter } from '@/lib/formats'
import type { Resume } from '@/lib/tableauAdmin'

const props = defineProps<{ resume: Resume }>()

const id = useId()
const quantite = ref<number | string>(100)

const lignes = computed(() => [
  { nom: 'Coût moyen par énigme', valeurs: props.resume.enigme },
  { nom: 'Coût moyen par thème', valeurs: props.resume.theme },
])

const projection = computed(() => projeter(props.resume.enigme.cout_moyen, quantite.value))
</script>

<template>
  <dl class="grid gap-4 sm:grid-cols-2">
    <div v-for="ligne in lignes" :key="ligne.nom" class="rounded-lg border p-4">
      <dt class="text-sm text-muted-foreground">{{ ligne.nom }}</dt>
      <dd class="mt-1 text-2xl font-semibold">
        {{ ligne.valeurs.cout_moyen === null ? '—' : dollars(ligne.valeurs.cout_moyen) }}
      </dd>
      <dd class="text-sm text-muted-foreground">
        {{ nombre(ligne.valeurs.generations) }} génération(s) réussie(s), dont
        {{ nombre(ligne.valeurs.generations_sans_cout) }} sans coût
      </dd>
    </div>
  </dl>
  <div class="flex flex-wrap items-end gap-4">
    <div class="flex flex-col gap-1">
      <label :for="id" class="text-sm">Nombre d’énigmes</label>
      <input
        :id="id"
        v-model="quantite"
        type="number"
        min="0"
        step="1"
        class="h-9 w-40 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
    </div>
    <p aria-live="polite" class="pb-1">
      Coût projeté :
      <output :for="id" class="text-xl font-semibold">
        {{ projection === null ? '—' : dollars(projection) }}
      </output>
    </p>
  </div>
  <p class="text-sm text-muted-foreground">
    Échecs compris. Les générations sans coût font baisser la moyenne. Le donjon 3D n’est pas
    compté.
  </p>
</template>
