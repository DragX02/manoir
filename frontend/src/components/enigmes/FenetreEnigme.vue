<script setup lang="ts">
import { computed, ref, watch } from 'vue'
git gimport AttenteIA from '@/components/partie/AttenteIA.vue'
import { FAMILLES, PAR_SLUG, type Famille } from '@/enigmes/catalogue'
import type { VueEnigme } from '@/enigmes/partie'
import type { Effet } from '@/lib/themes'

const props = defineProps<{
  enigme: VueEnigme
  chargement: boolean
  generation: boolean
  effet: Effet
  erreur: string
  echec: number
  succes: { message: string; points: number; niveauMonte: boolean } | null
  reussies: number
  parNiveau: number
}>()
const emit = defineEmits<{
  reponse: [valeur: Record<string, unknown>]
  indice: []
  reprendre: []
  continuer: []
  quitter: []
}>()

const composant = computed(() => PAR_SLUG[props.enigme.type]?.composant)
const secoue = ref(false)

watch(
  () => props.echec,
  () => {
    secoue.value = false
    requestAnimationFrame(() => (secoue.value = true))
  },
)
</script>

<template>
  <div class="voile">
    <section
      class="fenetre"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="`titre-${enigme.id}`"
      :class="{ 'enigme-faux': secoue }"
      @animationend="secoue = false"
    >
      <header class="entete">
        <div
          class="progression"
          :aria-label="`${reussies} énigmes réussies sur ${parNiveau} pour ce niveau`"
        >
          <span v-for="i in parNiveau" :key="i" :class="{ faite: i <= reussies }" />
        </div>
        <p class="etiquette">
          {{ FAMILLES[enigme.famille as Famille] }} · {{ enigme.nom_type }} · niveau
          {{ enigme.niveau }}
        </p>
        <h2 :id="`titre-${enigme.id}`">{{ enigme.titre }}</h2>
        <p class="scene">{{ enigme.mise_en_scene }}</p>
        <button
          type="button"
          class="fermer"
          aria-label="Quitter la partie"
          @click="emit('quitter')"
        >
          ×
        </button>
      </header>

      <div class="jeu">
        <component
          :is="composant"
          :key="enigme.id"
          :donnees="enigme.donnees"
          :noms="enigme.noms"
          :bloque="chargement || !!succes"
          @reponse="emit('reponse', $event)"
        />
      </div>

      <p v-if="echec && !succes && !chargement" :key="echec" class="retour faux" role="status">
        Rien ne se passe. Ce n’est pas la solution.
      </p>
      <p v-if="erreur" class="retour faux" role="alert">
        {{ erreur }}
        <button
          type="button"
          class="enigme-bouton"
          :disabled="chargement"
          @click="emit('reprendre')"
        >
          Réessayer
        </button>
      </p>

      <footer class="pied">
        <ol v-if="enigme.indices.length" class="indices">
          <li v-for="(indice, i) in enigme.indices" :key="i">{{ indice }}</li>
        </ol>
        <div class="actions">
          <span class="gain">{{ enigme.points_possibles }} points en jeu</span>
          <button
            type="button"
            class="enigme-bouton"
            :disabled="!enigme.indices_restants || chargement || !!succes"
            @click="emit('indice')"
          >
            Indice ({{ enigme.indices_restants }} restant{{
              enigme.indices_restants > 1 ? 's' : ''
            }}, −20 %)
          </button>
        </div>
      </footer>

      <Transition name="succes">
        <div v-if="generation && !succes" class="succes attente-ia">
          <AttenteIA :effet="effet" />
        </div>
      </Transition>

      <Transition name="succes">
        <div v-if="succes" class="succes" role="status">
          <p class="message">{{ succes.message }}</p>
          <p class="points">+{{ succes.points }} points</p>
          <p v-if="succes.niveauMonte" class="palier">Niveau {{ enigme.niveau + 1 }} débloqué !</p>
          <button
            type="button"
            class="enigme-bouton principal"
            :disabled="chargement"
            @click="emit('continuer')"
          >
            Énigme suivante
          </button>
        </div>
      </Transition>
    </section>
  </div>
</template>

<style scoped>
.voile {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: grid;
  justify-items: center;
  padding: 1rem;
  overflow-y: auto;
  background: rgb(5 3 3 / 0.82);
  backdrop-filter: blur(3px);
}

.fenetre {
  position: relative;
  display: grid;
  gap: 1rem;
  width: min(820px, 100%);
  margin-block: auto;
  padding: 1.25rem;
  border: 1px solid #3a2a26;
  border-top: 3px solid #8f0f1a;
  border-radius: 8px;
  background: linear-gradient(180deg, #170f10, #0c0909 60%);
  box-shadow: 0 30px 80px rgb(0 0 0 / 0.7);
}

.entete {
  display: grid;
  gap: 0.35rem;
  padding-right: 2rem;
}

.etiquette {
  margin: 0;
  font-size: 0.72rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #a08c74;
}

h2 {
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: clamp(1.4rem, 4vw, 2rem);
  font-weight: 500;
  color: #f2ece0;
}

.scene {
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-style: italic;
  font-size: 1.05rem;
  line-height: 1.5;
  color: #cfc2ad;
}

.fermer {
  position: absolute;
  top: 0.6rem;
  right: 0.7rem;
  width: 2.2rem;
  height: 2.2rem;
  border: none;
  background: none;
  font-size: 1.6rem;
  color: #8a7c6a;
  cursor: pointer;
}

.fermer:hover {
  color: #f2ece0;
}

.jeu {
  padding: 1rem 0;
  border-block: 1px solid #241a18;
}

.retour {
  margin: 0;
  text-align: center;
}

.faux {
  color: #ff6b7a;
}

.pied {
  display: grid;
  gap: 0.8rem;
}

.indices {
  display: grid;
  gap: 0.3rem;
  margin: 0;
  padding-left: 1.3rem;
  font-size: 0.9rem;
  color: #f5ce85;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.6rem;
}

.gain {
  font-variant-numeric: tabular-nums;
  color: #b8ab96;
}

.succes {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.8rem;
  padding: 1.5rem;
  border-radius: 8px;
  background: radial-gradient(circle at 50% 40%, rgb(90 10 18 / 0.92), rgb(8 5 5 / 0.96) 70%);
  text-align: center;
}

.attente-ia {
  background: radial-gradient(
    circle at 50% 40%,
    color-mix(in srgb, var(--p-panneau, #1c0f10) 94%, transparent),
    rgb(8 5 5 / 0.97) 75%
  );
}

.message {
  max-width: 40ch;
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: 1.4rem;
  color: #f2ece0;
}

.points {
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: 2.4rem;
  color: #f5ce85;
  text-shadow: 0 0 18px rgb(245 206 133 / 0.5);
}

.progression {
  display: flex;
  gap: 4px;
}

.progression span {
  width: 28px;
  height: 5px;
  border-radius: 3px;
  background: #2c201e;
}

.progression .faite {
  background: #d7263d;
}

.palier {
  margin: 0;
  font-size: 0.85rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ff6b7a;
}

.succes-enter-active {
  transition:
    opacity 400ms ease,
    transform 400ms cubic-bezier(0.22, 1, 0.36, 1);
}

.succes-enter-from {
  opacity: 0;
  transform: scale(0.96);
}

@media (max-width: 520px) {
  .fenetre {
    padding: 1rem 0.8rem;
  }
}
</style>
