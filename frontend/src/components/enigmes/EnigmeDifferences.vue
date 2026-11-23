<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  donnees: { taille: number; nombre: number; icones: string[]; gauche: number[]; droite: number[] }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { cases: number[] }] }>()

const icones = Object.fromEntries(
  Object.entries(import.meta.glob('@/assets/objets/*.svg', { eager: true, import: 'default' })).map(
    ([c, u]) => [c.split('/').pop()!.replace('.svg', ''), u as string],
  ),
)

const marques = ref<number[]>([])

function marquer(i: number) {
  if (props.bloque) return
  marques.value = marques.value.includes(i)
    ? marques.value.filter((x) => x !== i)
    : [...marques.value, i]
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Le vitrail de droite diffère du modèle en {{ donnees.nombre }} endroits. Touchez les cases qui
      ont changé.
    </p>
    <div class="vitraux">
      <div
        class="vitrail"
        :style="{ gridTemplateColumns: `repeat(${donnees.taille}, 1fr)` }"
        aria-label="Modèle"
      >
        <span v-for="(icone, i) in donnees.gauche" :key="i" class="enigme-case fixe">
          <img :src="icones[donnees.icones[icone]!]" alt="" />
        </span>
      </div>
      <div
        class="vitrail"
        :style="{ gridTemplateColumns: `repeat(${donnees.taille}, 1fr)` }"
        aria-label="Copie à comparer"
      >
        <button
          v-for="(icone, i) in donnees.droite"
          :key="i"
          type="button"
          class="enigme-case"
          :class="{ marquee: marques.includes(i) }"
          :aria-pressed="marques.includes(i)"
          :aria-label="`Case ${i + 1}`"
          @click="marquer(i)"
        >
          <img :src="icones[donnees.icones[icone]!]" alt="" />
        </button>
      </div>
    </div>
    <div class="enigme-ligne">
      <span>{{ marques.length }} / {{ donnees.nombre }} marquées</span>
      <button
        class="enigme-bouton principal"
        :disabled="bloque || marques.length !== donnees.nombre"
        @click="emit('reponse', { cases: marques })"
      >
        Valider
      </button>
    </div>
  </div>
</template>

<style scoped>
.vitraux {
  display: flex;
  justify-content: center;
  gap: 0.6rem;
  width: 100%;
}

.vitrail {
  display: grid;
  gap: 3px;
  width: min(320px, calc(50% - 0.3rem));
  padding: 4px;
  border: 3px solid #5a4426;
  border-radius: 6px;
  background: #0a0707;
}

.enigme-case img {
  width: 80%;
  height: 80%;
}

.fixe {
  cursor: default;
}

.marquee {
  border-color: #d7263d;
  background: #3a0a10;
  box-shadow: inset 0 0 0 2px #d7263d;
}
</style>
