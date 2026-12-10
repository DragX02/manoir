<script setup lang="ts">
import '@/enigmes/enigmes.css'

import { computed, onMounted, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import MentionIA from '@/components/MentionIA.vue'
import FenetreEnigme from '@/components/enigmes/FenetreEnigme.vue'
import AttenteIA from '@/components/partie/AttenteIA.vue'
import GuideFantome from '@/components/partie/GuideFantome.vue'
import { usePartie } from '@/enigmes/partie'
import { PALETTE_DEFAUT, variablesPalette } from '@/lib/palette'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const {
  partie,
  chargement,
  attenteIA,
  erreur,
  statut,
  echec,
  succes,
  reprendre,
  indice,
  repondre,
  continuer,
} = usePartie(String(route.params.id))

const style = computed(() => variablesPalette(partie.value?.palette ?? PALETTE_DEFAUT))

function quitter() {
  router.push({ name: 'nouvelle-partie' })
}

watch(statut, (valeur) => {
  if (valeur === 401) session.rafraichir()
})

onMounted(reprendre)
</script>

<template>
  <main :style="style" class="partie bg-(--p-fond) text-(--p-texte)">
    <header class="haut">
      <div>
        <p class="sur-titre text-(--p-lueur)">Le Manoir Valcourt</p>
        <h1>{{ partie?.theme ?? 'Énigmes du manoir' }}</h1>
        <p><MentionIA /></p>
      </div>
      <dl v-if="partie" class="hud">
        <div>
          <dt>Points</dt>
          <dd>{{ partie.points }}</dd>
        </div>
        <div>
          <dt>Résolues</dt>
          <dd>{{ partie.resolues }}</dd>
        </div>
        <div>
          <dt>Niveau</dt>
          <dd>{{ partie.niveau }}</dd>
        </div>
        <div>
          <dt>Palier</dt>
          <dd>{{ partie.reussies_niveau }}/{{ partie.par_niveau }}</dd>
        </div>
      </dl>
    </header>

    <section v-if="statut === 401" role="alert" class="message">
      <p>Il faut être connecté pour jouer.</p>
      <RouterLink :to="{ name: 'connexion', query: { redirection: route.fullPath } }" class="lien">
        Se connecter
      </RouterLink>
    </section>

    <section v-else-if="statut === 404" role="alert" class="message">
      <p>Cette partie n’existe pas ou elle est terminée.</p>
      <RouterLink :to="{ name: 'nouvelle-partie' }" class="lien">Nouvelle partie</RouterLink>
    </section>

    <section v-else-if="!partie" class="message">
      <p v-if="erreur" role="alert">{{ erreur }}</p>
      <AttenteIA v-else effet="bougies" titre="Le manoir ouvre ses portes…" />
      <button v-if="erreur" type="button" class="enigme-bouton" @click="reprendre">
        Réessayer
      </button>
    </section>

    <FenetreEnigme
      v-else
      :enigme="partie.enigme"
      :chargement="chargement"
      :generation="attenteIA"
      :effet="partie.effet"
      :erreur="erreur"
      :echec="echec"
      :succes="succes"
      :reussies="partie.reussies_niveau"
      :par-niveau="partie.par_niveau"
      @reponse="repondre"
      @indice="indice"
      @reprendre="reprendre"
      @continuer="continuer"
      @quitter="quitter"
    />

    <GuideFantome v-if="partie" :partie-id="partie.id" />

    <p class="mention">Textes de mise en scène générés par IA.</p>
  </main>
</template>

<style scoped>
.partie {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 1.2rem;
  min-height: 100vh;
  padding: 1.5rem 1rem 3rem;
  box-sizing: border-box;
  font-family: Inter, system-ui, sans-serif;
}

.haut {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  width: min(820px, 100%);
}

.sur-titre {
  margin: 0;
  font-size: 0.72rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: clamp(2rem, 6vw, 3rem);
  font-weight: 500;
}

.hud {
  display: flex;
  gap: 1.4rem;
  margin: 0;
}

.hud div {
  display: grid;
  justify-items: end;
}

dt {
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  opacity: 0.7;
}

dd {
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: 1.8rem;
  color: var(--p-lueur);
  font-variant-numeric: tabular-nums;
}

.message {
  display: grid;
  justify-items: center;
  gap: 1rem;
  margin-top: 4rem;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: 1.3rem;
}

.lien {
  padding: 0.6rem 1.2rem;
  border-radius: 6px;
  background: var(--p-accent);
  color: var(--p-sur-accent);
  font-family: Inter, sans-serif;
  font-size: 1rem;
  font-weight: 600;
}

.mention {
  margin: auto 0 0;
  font-size: 0.75rem;
  opacity: 0.6;
}
</style>
