<script setup lang="ts">
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Theme } from '@/lib/themes'

defineProps<{ theme: Theme; ouvert?: boolean }>()
</script>

<template>
  <Card class="h-full">
    <CardHeader>
      <CardTitle class="text-2xl">{{ theme.nom }}</CardTitle>
      <CardDescription class="text-base">{{ theme.accroche }}</CardDescription>
    </CardHeader>
    <CardContent class="flex flex-col gap-4">
      <p class="text-sm">
        <span class="text-muted-foreground">Maître des lieux :</span> {{ theme.antagoniste }}
      </p>
      <ul class="flex flex-wrap gap-2" aria-label="Lieux">
        <li v-for="lieu in theme.lieux" :key="lieu">
          <Badge variant="outline">{{ lieu }}</Badge>
        </li>
      </ul>
      <details :open="ouvert" class="text-sm">
        <summary class="cursor-pointer text-muted-foreground">Histoire et ambiance</summary>
        <p class="narration mt-3">{{ theme.description }}</p>
        <p class="narration mt-3 italic">{{ theme.ambiance }}</p>
      </details>
    </CardContent>
  </Card>
</template>
