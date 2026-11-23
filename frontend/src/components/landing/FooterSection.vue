<script setup lang="ts">
import { RouterLink } from 'vue-router'

import logo from '@/assets/marque/logo.svg'
import MentionIA from '@/components/MentionIA.vue'
import { liensSections } from '@/data/navigation'

const liensCompte = [
  { to: '/connexion', texte: 'Connexion' },
  { to: '/inscription', texte: 'Inscription' },
]

const liensInfos = [
  { to: '/tarifs', texte: 'Offres et tarifs' },
  { to: '/mentions-legales', texte: 'Mentions légales' },
  { to: '/mentions-legales#confidentialite', texte: 'Confidentialité' },
  { to: '/mentions-legales#conditions', texte: 'Conditions d’utilisation' },
  { to: '/mentions-legales#transparence-ia', texte: 'Transparence IA' },
]

const annee = new Date().getFullYear()

const styleLien = 'text-sm text-muted-foreground transition-colors hover:text-foreground'
</script>

<template>
  <footer class="border-t border-border">
    <div class="mx-auto max-w-6xl px-4 py-12">
      <div class="grid gap-10 md:grid-cols-4">
        <div>
          <img :src="logo" alt="Le Manoir Valcourt" width="287" height="64" class="h-9 w-auto" />
          <p class="mt-3 max-w-xs text-sm text-muted-foreground">
            Choisis ton thème, l’IA écrit les énigmes. Dark fantasy, gore explicite.
          </p>
        </div>

        <nav aria-labelledby="pied-jeu">
          <h2 id="pied-jeu" class="text-sm font-semibold uppercase tracking-wide">Le jeu</h2>
          <ul class="mt-3 space-y-2">
            <li v-for="lien in liensSections" :key="lien.href">
              <a :href="lien.href" :class="styleLien">{{ lien.texte }}</a>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="pied-compte">
          <h2 id="pied-compte" class="text-sm font-semibold uppercase tracking-wide">Compte</h2>
          <ul class="mt-3 space-y-2">
            <li v-for="lien in liensCompte" :key="lien.to">
              <RouterLink :to="lien.to" :class="styleLien">{{ lien.texte }}</RouterLink>
            </li>
          </ul>
        </nav>

        <nav aria-labelledby="pied-infos">
          <h2 id="pied-infos" class="text-sm font-semibold uppercase tracking-wide">
            Informations
          </h2>
          <ul class="mt-3 space-y-2">
            <li v-for="lien in liensInfos" :key="lien.to">
              <RouterLink :to="lien.to" :class="styleLien">{{ lien.texte }}</RouterLink>
            </li>
          </ul>
        </nav>
      </div>

      <div
        class="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-sm text-muted-foreground md:flex-row md:justify-between"
      >
        <p>© {{ annee }} Le Manoir Valcourt</p>
        <p>
          Contenu gore explicite · Propulsé par IA : réponses non garanties ·
          <MentionIA />
        </p>
      </div>
    </div>
  </footer>
</template>
