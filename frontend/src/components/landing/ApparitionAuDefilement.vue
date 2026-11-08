<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

// Enveloppe une section : elle apparaît en fondu quand elle entre à l'écran.
// Le contenu reste dans la page (lisible par les lecteurs d'écran), seul l'effet visuel est différé.
const racine = ref<HTMLElement | null>(null)
const visible = ref(false)
let observateur: IntersectionObserver | undefined

onMounted(() => {
  // Pas d'effet si l'utilisateur réduit les animations ou si le navigateur ne sait pas observer.
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduit || !('IntersectionObserver' in window) || !racine.value) {
    visible.value = true
    return
  }

  observateur = new IntersectionObserver(
    ([entree]) => {
      if (entree?.isIntersecting) {
        visible.value = true
        observateur?.disconnect() // l'effet ne se joue qu'une fois
      }
    },
    { threshold: 0.1 },
  )
  observateur.observe(racine.value)
})

onBeforeUnmount(() => observateur?.disconnect())
</script>

<template>
  <div
    ref="racine"
    class="transition duration-700 motion-reduce:transition-none"
    :class="visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'"
  >
    <slot />
  </div>
</template>
