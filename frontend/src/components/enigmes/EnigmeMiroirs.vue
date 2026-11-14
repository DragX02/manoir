<script setup lang="ts">
import { computed, ref } from 'vue'
import { tracerRayon } from '@/enigmes/logique'

const props = defineProps<{
  donnees: {
    largeur: number
    hauteur: number
    ligne: number
    cible: { x: number; y: number }
    miroirs: { x: number; y: number }[]
    sens: string[]
  }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { sens: string[] }] }>()

const C = 40
const d = props.donnees
const sens = ref([...d.sens])
const rayon = computed(() =>
  tracerRayon(d.largeur, d.hauteur, d.ligne, d.miroirs, sens.value, d.cible),
)
const chemin = computed(() =>
  rayon.value.parcours
    .map((p, i) => `${i ? 'L' : 'M'}${p.x * C + C / 2} ${p.y * C + C / 2}`)
    .join(''),
)

function pivoter(i: number) {
  if (props.bloque || rayon.value.touche) return
  sens.value[i] = sens.value[i] === '/' ? '\\' : '/'
  if (rayon.value.touche) emit('reponse', { sens: sens.value })
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Touchez un miroir pour le faire pivoter. Guidez le rayon de lune jusqu’au cristal rouge.
    </p>
    <svg
      class="plateau"
      :class="{ 'enigme-juste': rayon.touche }"
      :viewBox="`${-C} 0 ${(d.largeur + 1) * C} ${d.hauteur * C}`"
      role="img"
      aria-label="Plateau de miroirs"
    >
      <rect
        :x="0"
        :y="0"
        :width="d.largeur * C"
        :height="d.hauteur * C"
        fill="#0a0707"
        stroke="#5a4426"
        stroke-width="4"
      />
      <g stroke="#1e1716" stroke-width="1">
        <path v-for="x in d.largeur - 1" :key="`v${x}`" :d="`M${x * C} 0V${d.hauteur * C}`" />
        <path v-for="y in d.hauteur - 1" :key="`h${y}`" :d="`M0 ${y * C}H${d.largeur * C}`" />
      </g>
      <rect
        :x="-C + 6"
        :y="d.ligne * C + 8"
        :width="C - 10"
        :height="C - 16"
        rx="4"
        fill="#2a3440"
      />
      <path
        :d="chemin"
        stroke="#cfe3f2"
        stroke-width="4"
        fill="none"
        stroke-linejoin="round"
        opacity="0.9"
      />
      <path
        :d="chemin"
        stroke="#9fb4c9"
        stroke-width="10"
        fill="none"
        stroke-linejoin="round"
        opacity="0.25"
      />
      <polygon
        :points="`${d.cible.x * C + 20},${d.cible.y * C + 6} ${d.cible.x * C + 32},${d.cible.y * C + 20} ${d.cible.x * C + 20},${d.cible.y * C + 34} ${d.cible.x * C + 8},${d.cible.y * C + 20}`"
        :fill="rayon.touche ? '#ff3b4e' : '#8f0f1a'"
        stroke="#ff8a96"
        stroke-width="2"
      />
      <g
        v-for="(m, i) in d.miroirs"
        :key="i"
        class="miroir"
        role="button"
        :aria-label="`Miroir ${i + 1}`"
        tabindex="0"
        @click="pivoter(i)"
        @keydown.enter="pivoter(i)"
      >
        <rect :x="m.x * C + 2" :y="m.y * C + 2" :width="C - 4" :height="C - 4" fill="transparent" />
        <path
          :d="
            sens[i] === '/'
              ? `M${m.x * C + 6} ${m.y * C + C - 6}L${m.x * C + C - 6} ${m.y * C + 6}`
              : `M${m.x * C + 6} ${m.y * C + 6}L${m.x * C + C - 6} ${m.y * C + C - 6}`
          "
          stroke="#e6dcc8"
          stroke-width="5"
          stroke-linecap="round"
        />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.plateau {
  width: min(460px, 100%);
  height: auto;
}

.miroir {
  cursor: pointer;
}

.miroir:focus-visible {
  outline: 2px solid #d7263d;
}
</style>
