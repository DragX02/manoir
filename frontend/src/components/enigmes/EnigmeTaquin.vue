<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  donnees: { taille: number; image: string; grille: number[] }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { coups: number[] }] }>()

const images = Object.fromEntries(
  Object.entries(import.meta.glob('@/assets/pieces/*.svg', { eager: true, import: 'default' })).map(
    ([c, u]) => [c.split('/').pop()!.replace('.svg', ''), u as string],
  ),
)

const grille = ref([...props.donnees.grille])
const coups = ref<number[]>([])
const t = props.donnees.taille
const resolu = computed(() => grille.value.every((v, i) => v === (i === t * t - 1 ? 0 : i + 1)))

function glisser(index: number) {
  if (props.bloque || resolu.value) return
  const vide = grille.value.indexOf(0)
  if (
    Math.abs((index % t) - (vide % t)) + Math.abs(Math.floor(index / t) - Math.floor(vide / t)) !==
    1
  )
    return
  const tuile = grille.value[index]!
  grille.value[vide] = tuile
  grille.value[index] = 0
  coups.value.push(tuile)
  if (resolu.value) emit('reponse', { coups: coups.value })
}

function fond(tuile: number) {
  const i = tuile - 1
  return {
    backgroundImage: `url(${images[props.donnees.image]})`,
    backgroundSize: `${t * 100}% ${t * 100}%`,
    backgroundPosition: `${((i % t) / (t - 1)) * 100}% ${(Math.floor(i / t) / (t - 1)) * 100}%`,
  }
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Faites glisser les carreaux vers la case vide pour reconstituer le tableau. Coups :
      {{ coups.length }}
    </p>
    <div
      class="taquin"
      :class="{ 'enigme-juste': resolu }"
      :style="{ gridTemplateColumns: `repeat(${t}, 1fr)` }"
    >
      <button
        v-for="(tuile, i) in grille"
        :key="tuile"
        type="button"
        class="carreau"
        :class="{ vide: tuile === 0 }"
        :style="tuile ? fond(tuile) : undefined"
        :aria-label="tuile ? `Carreau ${tuile}` : 'Case vide'"
        :disabled="tuile === 0 || bloque"
        @click="glisser(i)"
      >
        <span v-if="tuile" class="numero">{{ tuile }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.taquin {
  display: grid;
  gap: 3px;
  width: min(420px, 100%);
  aspect-ratio: 16 / 9;
  padding: 4px;
  border: 3px solid #5a4426;
  border-radius: 6px;
  background: #050303;
}

.carreau {
  position: relative;
  padding: 0;
  border: none;
  border-radius: 2px;
  background-repeat: no-repeat;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform 120ms ease;
}

.carreau:active:not(:disabled) {
  transform: scale(0.96);
}

.vide {
  background: #050303;
  cursor: default;
}

.numero {
  position: absolute;
  top: 2px;
  left: 4px;
  font-size: 0.65rem;
  color: #f5ce85;
  text-shadow: 0 0 3px #000;
}
</style>
