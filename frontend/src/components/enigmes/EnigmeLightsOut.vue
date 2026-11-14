<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  donnees: { taille: number; grille: number[] }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { appuis: number[] }] }>()

const grille = ref([...props.donnees.grille])
const appuis = ref<number[]>([])
const t = props.donnees.taille
const resolu = computed(() => grille.value.every((v) => !v))

function souffler(i: number) {
  if (props.bloque || resolu.value) return
  const x = i % t
  const y = Math.floor(i / t)
  for (const [dx, dy] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    if (x + dx >= 0 && x + dx < t && y + dy >= 0 && y + dy < t)
      grille.value[x + dx + (y + dy) * t] = (grille.value[x + dx + (y + dy) * t] ?? 0) ^ 1
  }
  appuis.value.push(i)
  if (resolu.value) emit('reponse', { appuis: appuis.value })
}

function recommencer() {
  grille.value = [...props.donnees.grille]
  appuis.value = []
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Soufflez sur une bougie : elle et ses voisines directes changent d’état. Éteignez-les toutes.
    </p>
    <div class="bougies" :style="{ gridTemplateColumns: `repeat(${t}, 1fr)` }">
      <button
        v-for="(v, i) in grille"
        :key="i"
        type="button"
        class="enigme-case bougie"
        :class="{ allumee: v }"
        :aria-label="`Bougie ${i + 1} ${v ? 'allumée' : 'éteinte'}`"
        :disabled="bloque"
        @click="souffler(i)"
      >
        <span class="cire" />
        <span v-if="v" class="flamme" />
      </button>
    </div>
    <div class="enigme-ligne">
      <span>{{ grille.filter((v) => v).length }} bougies allumées</span>
      <button type="button" class="enigme-bouton" :disabled="bloque" @click="recommencer">
        Recommencer
      </button>
    </div>
  </div>
</template>

<style scoped>
.bougies {
  display: grid;
  gap: 6px;
  width: min(340px, 100%);
}

.bougie {
  position: relative;
  background: #0c0909;
}

.bougie.allumee {
  background: radial-gradient(circle at 50% 40%, rgb(245 206 133 / 0.35), #0c0909 70%);
}

.cire {
  position: absolute;
  bottom: 18%;
  left: 50%;
  width: 22%;
  height: 40%;
  border-radius: 2px;
  background: #d9cdb4;
  transform: translateX(-50%);
}

.flamme {
  position: absolute;
  bottom: 58%;
  left: 50%;
  width: 16%;
  height: 22%;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  background: radial-gradient(circle at 50% 70%, #fff3d6, #f5ce85 50%, #e8892b);
  transform: translateX(-50%);
  animation: vacille 1.6s infinite steps(1, end);
}
</style>
