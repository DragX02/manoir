<script setup lang="ts">
import { computed, ref } from 'vue'
import { cellulesReliees, E, N, O, ouvertures, S } from '@/enigmes/logique'

const props = defineProps<{
  donnees: {
    largeur: number
    hauteur: number
    source: number
    sortie: number
    pieces: { type: string }[]
    rotations: number[]
  }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { rotations: number[] }] }>()

const rotations = ref([...props.donnees.rotations])
const d = props.donnees
const reliees = computed(() =>
  cellulesReliees(d.largeur, d.hauteur, d.source, d.pieces, rotations.value),
)
const fin = d.largeur - 1 + d.sortie * d.largeur
const resolu = computed(
  () => reliees.value.has(fin) && !!(ouvertures(d.pieces[fin]!.type, rotations.value[fin]!) & E),
)

function tourner(i: number) {
  if (props.bloque || resolu.value) return
  rotations.value[i] = (rotations.value[i]! + 1) % 4
  if (resolu.value) emit('reponse', { rotations: rotations.value })
}

function traits(i: number) {
  const o = ouvertures(d.pieces[i]!.type, rotations.value[i]!)
  const segments: string[] = []
  if (o & N) segments.push('M20 20V0')
  if (o & E) segments.push('M20 20H40')
  if (o & S) segments.push('M20 20V40')
  if (o & O) segments.push('M20 20H0')
  return segments.join('')
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Tournez les tuyaux pour relier la cuve de sang, à gauche, à l’autel, à droite.
    </p>
    <div class="reseau">
      <span class="borne gauche" :style="{ top: `${((d.source + 0.5) / d.hauteur) * 100}%` }"
        >Cuve</span
      >
      <div
        class="grille"
        :class="{ 'enigme-juste': resolu }"
        :style="{ gridTemplateColumns: `repeat(${d.largeur}, 1fr)` }"
      >
        <button
          v-for="(p, i) in d.pieces"
          :key="i"
          type="button"
          class="enigme-case tuyau"
          :aria-label="`Tuyau ${i + 1}`"
          :disabled="bloque"
          @click="tourner(i)"
        >
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <path
              :d="traits(i)"
              stroke="#4e4a46"
              stroke-width="12"
              stroke-linecap="square"
              fill="none"
            />
            <path
              :d="traits(i)"
              :stroke="reliees.has(i) ? '#d7263d' : '#7a756f'"
              stroke-width="6"
              stroke-linecap="round"
              fill="none"
            />
            <circle cx="20" cy="20" r="5" :fill="reliees.has(i) ? '#d7263d' : '#7a756f'" />
          </svg>
        </button>
      </div>
      <span class="borne droite" :style="{ top: `${((d.sortie + 0.5) / d.hauteur) * 100}%` }"
        >Autel</span
      >
    </div>
  </div>
</template>

<style scoped>
.reseau {
  position: relative;
  width: min(460px, 100%);
  padding: 0 46px;
  box-sizing: border-box;
}

.grille {
  display: grid;
  gap: 2px;
  padding: 4px;
  border: 3px solid #5a4426;
  border-radius: 6px;
  background: #0a0707;
}

.tuyau {
  border-radius: 2px;
}

.tuyau svg {
  width: 100%;
  height: 100%;
  transition: transform 150ms ease;
}

.borne {
  position: absolute;
  transform: translateY(-50%);
  font-size: 0.72rem;
  color: #f5ce85;
}

.gauche {
  left: 0;
}

.droite {
  right: 0;
}
</style>
