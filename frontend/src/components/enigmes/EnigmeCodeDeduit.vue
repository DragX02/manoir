<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  donnees: { longueur: number; indices: { essai: string; bien: number; mal: number }[] }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { code: string }] }>()

const molettes = ref(Array.from({ length: props.donnees.longueur }, () => 0))

function tourner(i: number, pas: number) {
  if (props.bloque) return
  molettes.value[i] = (molettes.value[i]! + pas + 10) % 10
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Le cadenas attend {{ donnees.longueur }} chiffres, tous différents. Des essais ratés ont été
      notés autour de vous.
    </p>
    <ul class="essais">
      <li v-for="(indice, i) in donnees.indices" :key="i">
        <span class="support">{{ noms[i] ?? `Note ${i + 1}` }}</span>
        <span class="chiffres">
          <span v-for="(c, j) in indice.essai" :key="j" class="chiffre">{{ c }}</span>
        </span>
        <span class="retour">
          <span>{{ indice.bien }} bien placé{{ indice.bien > 1 ? 's' : '' }}</span>
          <span>{{ indice.mal }} mal placé{{ indice.mal > 1 ? 's' : '' }}</span>
        </span>
      </li>
    </ul>
    <div class="cadenas" role="group" aria-label="Molettes du cadenas">
      <div v-for="(m, i) in molettes" :key="i" class="molette">
        <button
          type="button"
          class="enigme-bouton fleche"
          :aria-label="`Augmenter le chiffre ${i + 1}`"
          :disabled="bloque"
          @click="tourner(i, 1)"
        >
          ▲
        </button>
        <span class="valeur">{{ m }}</span>
        <button
          type="button"
          class="enigme-bouton fleche"
          :aria-label="`Diminuer le chiffre ${i + 1}`"
          :disabled="bloque"
          @click="tourner(i, -1)"
        >
          ▼
        </button>
      </div>
    </div>
    <button
      class="enigme-bouton principal"
      :disabled="bloque"
      @click="emit('reponse', { code: molettes.join('') })"
    >
      Ouvrir le cadenas
    </button>
  </div>
</template>

<style scoped>
.essais {
  display: grid;
  gap: 0.4rem;
  width: min(520px, 100%);
  margin: 0;
  padding: 0;
  list-style: none;
}

.essais li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 0.8rem;
  padding: 0.5rem 0.7rem;
  border-left: 2px solid #8f0f1a;
  background: #1a1214;
}

.support {
  min-width: 0;
  font-size: 0.8rem;
  color: #b8ab96;
}

.chiffres {
  display: flex;
  gap: 3px;
}

.chiffre {
  display: grid;
  place-items: center;
  width: 1.7rem;
  height: 2rem;
  border-radius: 3px;
  background: #0c0a0a;
  font-family: Georgia, serif;
  font-size: 1.1rem;
}

.retour {
  display: grid;
  font-size: 0.75rem;
  color: #f5ce85;
}

.cadenas {
  display: flex;
  gap: 0.5rem;
  padding: 0.8rem;
  border: 2px solid #6a655e;
  border-radius: 10px;
  background: linear-gradient(160deg, #4e4a46, #2a2826);
}

.molette {
  display: grid;
  justify-items: center;
  gap: 0.3rem;
}

.fleche {
  padding: 0.2rem 0.7rem;
  font-size: 0.75rem;
}

.valeur {
  display: grid;
  place-items: center;
  width: 2.4rem;
  height: 2.8rem;
  border-radius: 4px;
  background: #0c0a0a;
  font-family: Georgia, serif;
  font-size: 1.6rem;
  color: #f2ece0;
}
</style>
