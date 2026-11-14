<script setup lang="ts">
import type { CategorieEnigmes } from '@/lib/parties'

defineProps<{ categories: CategorieEnigmes[] }>()

const selection = defineModel<string[]>({ required: true })

function idsDe(categorie: CategorieEnigmes) {
  return categorie.types.map((type) => type.id)
}

function toutCoche(categorie: CategorieEnigmes) {
  return idsDe(categorie).every((id) => selection.value.includes(id))
}

function basculer(categorie: CategorieEnigmes) {
  const ids = idsDe(categorie)
  selection.value = toutCoche(categorie)
    ? selection.value.filter((id) => !ids.includes(id))
    : [...new Set([...selection.value, ...ids])]
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <fieldset
      v-for="categorie in categories"
      :key="categorie.id"
      class="min-w-0 rounded-lg border border-(--p-mur) px-4 pt-2 pb-4"
    >
      <legend class="flex items-center gap-4 px-2">
        <span class="font-serif text-xl">{{ categorie.nom }}</span>
        <button
          type="button"
          class="min-h-8 rounded px-2 text-sm text-(--p-lueur) underline"
          @click="basculer(categorie)"
        >
          {{ toutCoche(categorie) ? 'tout décocher' : 'tout cocher' }}
        </button>
      </legend>
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label
          v-for="type in categorie.types"
          :key="type.id"
          class="flex min-h-19 cursor-pointer items-start gap-3 rounded-md border border-(--p-mur) p-3 has-checked:border-(--p-accent) has-checked:bg-(--p-panneau)"
        >
          <input
            v-model="selection"
            type="checkbox"
            :value="type.id"
            class="mt-0.5 size-4.5 shrink-0 accent-(--p-accent)"
          />
          <span class="flex flex-col gap-1">
            <span class="font-semibold">{{ type.nom }}</span>
            <span class="text-sm opacity-80">{{ type.description }}</span>
          </span>
        </label>
      </div>
    </fieldset>
  </div>
</template>
