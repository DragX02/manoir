<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ donnees: { termes: number[] }; noms: string[]; bloque: boolean }>()
const emit = defineEmits<{ reponse: [valeur: { valeur: string }] }>()

const valeur = ref('')
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Des nombres sont gravés sur les dalles. Quelle est la dalle suivante ?
    </p>
    <ol class="dalles">
      <li v-for="(t, i) in donnees.termes" :key="i" class="dalle">{{ t }}</li>
      <li class="dalle vide">?</li>
    </ol>
    <form class="enigme-ligne" @submit.prevent="emit('reponse', { valeur })">
      <label class="sr" for="suite-valeur">Nombre suivant</label>
      <input
        id="suite-valeur"
        v-model="valeur"
        class="enigme-saisie"
        inputmode="numeric"
        placeholder="?"
        :disabled="bloque"
      />
      <button class="enigme-bouton principal" :disabled="bloque || !valeur.trim()">Graver</button>
    </form>
  </div>
</template>

<style scoped>
.dalles {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dalle {
  display: grid;
  place-items: center;
  min-width: 3.4rem;
  height: 3.4rem;
  padding: 0 0.4rem;
  border: 1px solid #4a3a33;
  border-radius: 4px;
  background: linear-gradient(160deg, #3a322e, #1c1615);
  font-family: Georgia, serif;
  font-size: 1.3rem;
  color: #e6dcc8;
  font-variant-numeric: tabular-nums;
  box-shadow: inset 0 -3px 0 rgb(0 0 0 / 0.4);
}

.vide {
  border-style: dashed;
  border-color: #b3122a;
  color: #d7263d;
}

.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
