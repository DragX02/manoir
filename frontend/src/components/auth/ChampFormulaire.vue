<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  id: string
  label: string
  type?: string
  autocomplete?: string
  maxlength?: number
  desactive?: boolean
  erreurs?: string[]
}>()

const valeur = defineModel<string>({ required: true })

const idErreur = computed(() => `${props.id}-erreur`)
const enErreur = computed(() => !!props.erreurs?.length)
</script>

<template>
  <div class="flex flex-col gap-2">
    <label :for="id" class="font-medium">{{ label }}</label>
    <input
      :id="id"
      v-model="valeur"
      :type="type ?? 'text'"
      :autocomplete="autocomplete"
      :maxlength="maxlength"
      :disabled="desactive"
      :aria-invalid="enErreur"
      :aria-describedby="enErreur ? idErreur : undefined"
      class="h-10 rounded-md border border-input bg-background px-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
    />
    <p v-if="enErreur" :id="idErreur" class="text-sm text-destructive">
      {{ erreurs?.join(' ') }}
    </p>
  </div>
</template>
