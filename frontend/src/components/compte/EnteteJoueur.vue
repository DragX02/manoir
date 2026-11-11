<script setup lang="ts">
import { RouterLink } from 'vue-router'

import logo from '@/assets/marque/logo.svg'

import MenuCompte from './MenuCompte.vue'
</script>

<template>
  <!-- En-tête des pages réservées aux joueurs connectés : logo à gauche, menu du compte à droite. -->
  <header class="flex items-center justify-between gap-4">
    <RouterLink to="/dashboard" aria-label="Le Manoir Valcourt, tableau de bord">
      <img :src="logo" alt="Le Manoir" width="287" height="64" class="h-9 w-auto" />
    </RouterLink>
    <MenuCompte />
  </header>
</template>
