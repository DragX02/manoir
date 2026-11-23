<script setup lang="ts">
import { RouterLink } from 'vue-router'

import { lienTransparenceIA } from '@/data/legal'
</script>

<template>
  <span class="text-sm">
    Contenu généré par une IA ·
    <RouterLink :to="lienTransparenceIA" class="underline underline-offset-4 hover:no-underline">
      En savoir plus
    </RouterLink>
  </span>
</template>
