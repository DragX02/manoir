<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'

import SacGrille from '@/components/partie/SacGrille.vue'
import ScenePersonnage from '@/components/personnages/ScenePersonnage.vue'
import { Button } from '@/components/ui/button'
import { auraPour } from '@/donjon/regles'
import { useDonjonStore } from '@/stores/donjon'

const emit = defineEmits<{ fermer: []; equipement: [] }>()
const donjon = useDonjonStore()
const fenetre = ref<HTMLElement | null>(null)

const focusables = () => [
  ...(fenetre.value?.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"])') ??
    []),
]

onMounted(async () => {
  await nextTick()
  const premier = fenetre.value?.querySelector<HTMLElement>('.sac-case[tabindex="0"]')
  ;(premier ?? focusables()[0] ?? fenetre.value)?.focus()
})

function garderFocus(e: KeyboardEvent) {
  const liste = focusables()
  if (!liste.length) return
  const premier = liste[0]!
  const dernier = liste[liste.length - 1]!
  if (e.shiftKey && document.activeElement === premier) {
    e.preventDefault()
    dernier.focus()
  } else if (!e.shiftKey && document.activeElement === dernier) {
    e.preventDefault()
    premier.focus()
  }
}
</script>

<template>
  <section
    ref="fenetre"
    class="donjon-inventaire"
    role="dialog"
    aria-modal="true"
    aria-labelledby="titre-inventaire"
    tabindex="-1"
    @keydown.esc.stop="emit('fermer')"
    @keydown.tab="garderFocus"
  >
    <header class="flex items-center gap-3">
      <h2 id="titre-inventaire" class="text-xl font-semibold">Inventaire</h2>
      <span class="text-sm text-muted-foreground">B pour fermer</span>
      <Button class="ml-auto" size="sm" variant="outline" @click="emit('fermer')">Fermer</Button>
    </header>

    <div class="grid min-h-0 flex-1 gap-4 overflow-y-auto md:grid-cols-[minmax(0,13rem)_1fr]">
      <div class="h-56 overflow-hidden rounded-lg border bg-black/40 md:h-full md:max-h-96">
        <ScenePersonnage
          v-if="donjon.profil"
          :classe="donjon.profil.classe"
          :graine="donjon.profil.id"
          :apparence="donjon.apparence"
          :tenue="donjon.tenue"
          :aura="donjon.arme ? auraPour(donjon.arme.enchant)?.couleur : null"
          libre
        />
      </div>
      <SacGrille @equipement="emit('equipement')" />
    </div>
  </section>
</template>
