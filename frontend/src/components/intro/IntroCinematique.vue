<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { playIntro, type IntroControle } from './intro-cinematic.js'

const props = defineProps<{ auto?: boolean }>()
const emit = defineEmits<{ fin: [] }>()
const scene = ref<HTMLElement | null>(null)
const lancee = ref(false)
let intro: IntroControle | null = null

async function lancer() {
  if (!scene.value) return
  lancee.value = true
  intro = await playIntro(scene.value, { onEnd: () => emit('fin') })
}

onMounted(() => {
  if (props.auto) lancer()
})

onBeforeUnmount(() => intro?.stop())
</script>

<template>
  <div class="fixed inset-0 z-50 bg-black">
    <div ref="scene" class="absolute inset-0"></div>
    <div
      v-if="!lancee"
      class="absolute inset-0 flex flex-col items-center justify-center gap-6 text-center text-white"
    >
      <p class="text-sm opacity-70">Active le son pour la musique et la voix de Lyra.</p>
      <button
        type="button"
        class="rounded-lg bg-purple-700 px-8 py-3 text-lg font-semibold hover:bg-purple-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
        @click="lancer"
      >
        ▶ Lancer l'intro
      </button>
      <button type="button" class="text-sm underline opacity-70" @click="emit('fin')">
        Passer
      </button>
    </div>
  </div>
</template>
