<script setup lang="ts">
import { ref, watch } from 'vue'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { changerSimulation, type CategorieSimulee, type Simulation } from '@/lib/tableauAdmin'

const props = defineProps<{ simulation: Simulation }>()
const emit = defineEmits<{ change: [Simulation] }>()

const choix = ref<CategorieSimulee>(props.simulation.panne_simulee)
const enCours = ref(false)
const message = ref('')

watch(
  () => props.simulation.panne_simulee,
  (valeur) => (choix.value = valeur),
)

const nomDe = (code: CategorieSimulee) =>
  props.simulation.choix.find((c) => c.code === code)?.nom ?? code

async function appliquer() {
  enCours.value = true
  message.value = ''
  try {
    const nouvelle = await changerSimulation(choix.value)
    emit('change', nouvelle)
    message.value = nouvelle.panne_simulee
      ? `Panne « ${nomDe(nouvelle.panne_simulee)} » active.`
      : 'Plus aucune panne simulée.'
  } catch {
    message.value = 'Le réglage n’a pas pu être enregistré.'
  } finally {
    enCours.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p>
      <Badge v-if="simulation.panne_simulee" variant="destructive">
        Active : {{ nomDe(simulation.panne_simulee) }}
      </Badge>
      <Badge v-else variant="outline">Aucune panne simulée</Badge>
    </p>
    <fieldset class="flex flex-wrap gap-x-6 gap-y-2">
      <legend class="sr-only">Panne à simuler</legend>
      <label v-for="option in simulation.choix" :key="option.code" class="flex items-center gap-2">
        <input
          v-model="choix"
          type="radio"
          name="panne-simulee"
          :value="option.code"
          class="size-4 accent-primary"
        />
        {{ option.nom }}
      </label>
    </fieldset>
    <div class="flex flex-wrap items-center gap-4">
      <Button :disabled="enCours || choix === simulation.panne_simulee" @click="appliquer">
        {{ enCours ? 'Enregistrement…' : 'Appliquer' }}
      </Button>
      <p role="status" class="text-sm text-muted-foreground">{{ message }}</p>
    </div>
  </div>
</template>
