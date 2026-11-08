<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<!-- Vue provisoire : les sections de la landing page seront ajoutées à partir de l'étape 4. -->
<template>
  <main class="flex min-h-screen flex-col items-center justify-center gap-4">
    <h1 class="text-4xl font-semibold">Le Manoir Valcourt</h1>
    <nav class="flex gap-4">
      <RouterLink to="/connexion">Connexion</RouterLink>
      <RouterLink to="/inscription">Inscription</RouterLink>
      <RouterLink to="/mentions-legales">Mentions légales</RouterLink>
    </nav>
  </main>
</template>
