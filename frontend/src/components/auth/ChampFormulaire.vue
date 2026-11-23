<script setup lang="ts">
import { Eye, EyeOff } from '@lucide/vue'
import { computed, ref } from 'vue'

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

// Un champ de mot de passe a un œil pour montrer ou cacher ce qu'on tape.
const estMotDePasse = computed(() => props.type === 'password')
const visible = ref(false)
const typeAffiche = computed(() =>
  estMotDePasse.value && visible.value ? 'text' : (props.type ?? 'text'),
)
</script>

<template>
  <div class="flex flex-col gap-2">
    <label :for="id" class="font-medium">{{ label }}</label>
    <div class="relative">
      <input
        :id="id"
        v-model="valeur"
        :type="typeAffiche"
        :autocomplete="autocomplete"
        :maxlength="maxlength"
        :disabled="desactive"
        :aria-invalid="enErreur"
        :aria-describedby="enErreur ? idErreur : undefined"
        :class="[
          'h-10 w-full rounded-md border border-input bg-background px-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive',
          estMotDePasse && 'pr-11',
        ]"
      />
      <button
        v-if="estMotDePasse"
        type="button"
        :aria-label="visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
        :aria-pressed="visible"
        :disabled="desactive"
        class="absolute top-1/2 right-1 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
        @click="visible = !visible"
      >
        <EyeOff v-if="visible" class="size-4" aria-hidden="true" />
        <Eye v-else class="size-4" aria-hidden="true" />
      </button>
    </div>
    <p v-if="enErreur" :id="idErreur" class="text-sm text-destructive">
      {{ erreurs?.join(' ') }}
    </p>
  </div>
</template>
