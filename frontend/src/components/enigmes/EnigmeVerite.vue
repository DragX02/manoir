<script setup lang="ts">
import { texteDeclaration, type Declaration } from '@/enigmes/logique'

defineProps<{
  donnees: { gardiens: number; portes: string[]; declarations: Declaration[] }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { porte: number }] }>()
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Une seule porte mène dehors. Certains gardiens mentent toujours, les autres ne mentent jamais,
      et au moins l’un d’eux ment.
    </p>
    <div class="gardiens">
      <figure v-for="(d, i) in donnees.declarations" :key="i" class="gardien">
        <svg viewBox="0 0 40 52" aria-hidden="true">
          <path d="M8 52C8 34 14 26 20 26C26 26 32 34 32 52Z" fill="#1a1214" />
          <ellipse cx="20" cy="17" rx="8" ry="10" fill="#cfc6ba" />
          <path d="M11 14C11 6 29 6 29 14C25 10 15 10 11 14Z" fill="#0a0707" />
          <circle cx="17" cy="17" r="1.4" fill="#ff3b4e" />
          <circle cx="23" cy="17" r="1.4" fill="#ff3b4e" />
        </svg>
        <figcaption>
          <strong>{{ noms[i] ?? `Gardien ${i + 1}` }}</strong>
          <span>{{ texteDeclaration(d, noms, donnees.portes) }}</span>
        </figcaption>
      </figure>
    </div>
    <div class="portes">
      <button
        v-for="(p, i) in donnees.portes"
        :key="p"
        type="button"
        class="porte"
        :disabled="bloque"
        @click="emit('reponse', { porte: i })"
      >
        <span class="battant" />
        Porte {{ p }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.gardiens {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 0.8rem;
  width: min(640px, 100%);
}

.gardien {
  display: flex;
  gap: 0.6rem;
  margin: 0;
  padding: 0.7rem;
  border: 1px solid #3a2a26;
  border-radius: 6px;
  background: #1a1214;
}

.gardien svg {
  width: 40px;
  flex: none;
}

figcaption {
  display: grid;
  gap: 0.3rem;
  min-width: 0;
}

figcaption span {
  font-family: Georgia, serif;
  font-style: italic;
  color: #e6dcc8;
}

.portes {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem;
}

.porte {
  display: grid;
  justify-items: center;
  gap: 0.4rem;
  padding: 0.6rem;
  border: 1px solid #3a2a26;
  border-radius: 6px;
  background: #110c0d;
  color: #e6dcc8;
  font: inherit;
  cursor: pointer;
}

.porte:hover:not(:disabled) {
  border-color: #b3122a;
}

.porte:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.battant {
  width: 60px;
  height: 84px;
  border: 3px solid #3a2d28;
  border-radius: 30px 30px 2px 2px;
  background: repeating-linear-gradient(90deg, #2a1b14 0 13px, #160e0b 13px 15px);
}
</style>
