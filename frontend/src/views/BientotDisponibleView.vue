<script setup lang="ts">
import { useRoute, RouterLink } from 'vue-router'

import { Button } from '@/components/ui/button'

const route = useRoute()
</script>

<template>
  <main
    class="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-6 px-4 text-center"
  >
    <h1 class="text-4xl font-semibold">{{ route.meta.titre }}</h1>
    <p class="narration">Cette page sera bientôt disponible.</p>
    <Button as-child>
      <RouterLink to="/">Retour à l'accueil</RouterLink>
    </Button>
  </main>
</template>
