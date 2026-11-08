<script setup lang="ts">
import { RouterLink } from 'vue-router'

import logo from '@/assets/marque/logo.svg'

const liens = [
  { to: '/mentions-legales', texte: 'Mentions légales' },
  { to: '/connexion', texte: 'Connexion' },
  { to: '/inscription', texte: 'Inscription' },
]

const annee = new Date().getFullYear()
</script>

<template>
  <footer class="border-t border-border">
    <div
      class="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-10 text-center md:flex-row md:justify-between md:text-left"
    >
      <div class="flex flex-col items-center gap-2 md:items-start">
        <img :src="logo" alt="Le Manoir Valcourt" class="h-8 w-auto" />
        <p class="text-sm text-muted-foreground">© {{ annee }} Le Manoir Valcourt</p>
      </div>

      <nav aria-label="Pied de page">
        <ul class="flex flex-wrap justify-center gap-x-6 gap-y-2">
          <li v-for="lien in liens" :key="lien.to">
            <RouterLink
              :to="lien.to"
              class="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {{ lien.texte }}
            </RouterLink>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
