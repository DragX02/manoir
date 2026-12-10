<script setup lang="ts">
import { Check } from '@lucide/vue'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { nombre } from '@/lib/formats'
import { prixMensuel, type Palier } from '@/lib/tarifs'

defineProps<{ paliers: Palier[] }>()

const AVANTAGES: Record<string, string> = {
  gratuit: 'Pour découvrir le manoir et le donjon',
  aventurier: 'Pour jouer chaque soir sans compter',
  legende: 'Pour les longues campagnes de dix étages',
}
</script>

<template>
  <ul class="grid gap-6 md:grid-cols-3">
    <li v-for="palier in paliers" :key="palier.code">
      <Card class="h-full">
        <CardHeader>
          <CardTitle class="text-2xl">{{ palier.nom }}</CardTitle>
          <CardDescription class="text-base">{{ prixMensuel(palier) }}</CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-2">
          <p class="flex gap-2">
            <Check class="mt-1 size-4 shrink-0 text-sang-vif" aria-hidden="true" />
            <span>{{ nombre(palier.quota_jour) }} générations IA par 24 h</span>
          </p>
          <p v-if="AVANTAGES[palier.code]" class="flex gap-2">
            <Check class="mt-1 size-4 shrink-0 text-sang-vif" aria-hidden="true" />
            <span>{{ AVANTAGES[palier.code] }}</span>
          </p>
        </CardContent>
      </Card>
    </li>
  </ul>
</template>
