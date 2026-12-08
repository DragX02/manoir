<script setup lang="ts">
import { useId } from 'vue'

import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'

defineProps<{
  titre: string
  description?: string
  source: { donnees: unknown; erreur: string; enCours: boolean }
  vide?: string | false
}>()

const id = useId()
</script>

<template>
  <Card role="region" :aria-labelledby="id" :aria-busy="source.enCours" class="min-w-0">
    <CardHeader>
      <h2 :id="id" class="text-2xl font-semibold">{{ titre }}</h2>
      <CardDescription v-if="description">{{ description }}</CardDescription>
    </CardHeader>
    <CardContent class="flex flex-col gap-4">
      <slot name="commandes" />
      <p v-if="source.erreur" role="alert" class="text-destructive">{{ source.erreur }}</p>
      <p v-else-if="source.donnees === null" role="status" class="text-muted-foreground">
        Chargement…
      </p>
      <p v-else-if="vide" class="text-muted-foreground">{{ vide }}</p>
      <slot v-else />
    </CardContent>
  </Card>
</template>
