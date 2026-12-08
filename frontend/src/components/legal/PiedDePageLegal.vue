<script setup lang="ts">
import { RouterLink } from 'vue-router'

const liens = [
  { to: '/mentions-legales', texte: 'Mentions légales' },
  { to: '/mentions-legales#confidentialite', texte: 'Confidentialité' },
  { to: '/mentions-legales#transparence-ia', texte: 'Transparence IA' },
]
</script>

<template>
  <footer class="border-t border-border px-4 py-4 text-sm text-muted-foreground">
    <nav aria-label="Informations légales" class="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2">
      <span>Le Manoir Valcourt · projet d’étudiants de l’IFOSUP Wavre</span>
      <RouterLink
        v-for="lien in liens"
        :key="lien.to"
        :to="lien.to"
        class="underline underline-offset-4 hover:text-foreground"
      >
        {{ lien.texte }}
      </RouterLink>
    </nav>
  </footer>
</template>
