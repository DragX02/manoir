<script setup lang="ts">
import { ref } from 'vue'

import { demanderGuide } from '@/enigmes/partie'
import { ErreurApi } from '@/lib/api'

const props = defineProps<{ partieId: number | string }>()

type Echange = { question: string; reponse: string; refus: boolean }

const ouvert = ref(false)
const question = ref('')
const echanges = ref<Echange[]>([])
const attente = ref(false)

async function envoyer() {
  const texte = question.value.trim()
  if (!texte || attente.value) return
  attente.value = true
  try {
    const resultat = await demanderGuide(props.partieId, texte)
    echanges.value.push({ question: texte, reponse: resultat.reponse, refus: false })
    question.value = ''
  } catch (e) {
    const message = e instanceof ErreurApi ? e.message : 'Le guide ne répond pas.'
    echanges.value.push({ question: texte, reponse: message, refus: true })
  } finally {
    attente.value = false
  }
}
</script>

<template>
  <div class="guide">
    <section v-if="ouvert" class="panneau" aria-label="Guide du manoir">
      <header class="entete">
        <h2>Le Guide</h2>
        <button type="button" class="fermer" aria-label="Fermer le guide" @click="ouvert = false">
          ×
        </button>
      </header>
      <p v-if="!echanges.length" class="vide">
        Pose une question sur les règles ou sur l’énigme. Le guide ne connaît pas la solution.
      </p>
      <ol class="echanges">
        <li v-for="(echange, i) in echanges" :key="i">
          <p class="question">{{ echange.question }}</p>
          <p :class="echange.refus ? 'refus' : 'reponse'" role="status">{{ echange.reponse }}</p>
        </li>
      </ol>
      <p class="mention-ia" role="note">
        Vous parlez à une IA. Ses réponses peuvent contenir des erreurs.
      </p>
      <form class="formulaire" @submit.prevent="envoyer">
        <label for="question-guide" class="sr-only">Ta question au guide</label>
        <textarea
          id="question-guide"
          v-model="question"
          maxlength="300"
          rows="2"
          placeholder="Comment fonctionne cette énigme ?"
          :disabled="attente"
        />
        <button type="submit" class="envoyer" :disabled="attente || !question.trim()">
          {{ attente ? 'Le guide réfléchit…' : 'Demander' }}
        </button>
      </form>
    </section>
    <button v-else type="button" class="ouvrir" :aria-expanded="ouvert" @click="ouvert = true">
      Demander au guide
    </button>
  </div>
</template>

<style scoped>
.guide {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 60;
  font-family: Inter, system-ui, sans-serif;
}

.ouvrir,
.envoyer {
  min-height: 2.75rem;
  padding: 0 1.1rem;
  border: none;
  border-radius: 6px;
  background: var(--p-accent, #b3122a);
  color: var(--p-sur-accent, #fbefe6);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.envoyer:disabled {
  opacity: 0.5;
  cursor: default;
}

.panneau {
  display: grid;
  gap: 0.75rem;
  width: min(360px, calc(100vw - 2rem));
  max-height: min(520px, calc(100vh - 2rem));
  padding: 1rem;
  overflow-y: auto;
  border: 1px solid var(--p-mur, #5a2328);
  border-radius: 8px;
  background: var(--p-panneau, #1c0f10);
  color: var(--p-texte, #ecdfcc);
  box-shadow: 0 20px 60px rgb(0 0 0 / 0.6);
}

.entete {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

h2 {
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: 1.4rem;
  font-weight: 500;
}

.fermer {
  width: 2.75rem;
  height: 2.75rem;
  border: none;
  background: none;
  color: inherit;
  font-size: 1.5rem;
  cursor: pointer;
}

.vide {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.75;
}

.mention-ia {
  margin: 0;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--p-mur, #5a2328);
  border-radius: 6px;
  font-size: 0.85rem;
  font-weight: 600;
}

.echanges {
  display: grid;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.question {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.8;
}

.reponse,
.refus {
  margin: 0.25rem 0 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: 1.05rem;
  line-height: 1.45;
}

.refus {
  color: #ffb3bc;
}

.formulaire {
  display: grid;
  gap: 0.5rem;
}

textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 0.6rem;
  border: 1px solid var(--p-mur, #5a2328);
  border-radius: 6px;
  background: var(--p-fond, #120809);
  color: inherit;
  font: inherit;
  resize: vertical;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
