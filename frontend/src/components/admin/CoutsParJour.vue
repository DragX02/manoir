<script setup lang="ts">
import { computed } from 'vue'

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { dateDuJour, dollars, nombre } from '@/lib/formats'
import type { CoutDuJour } from '@/lib/tableauAdmin'

const props = defineProps<{ jours: CoutDuJour[] }>()

const maximum = computed(() => Math.max(0, ...props.jours.map((j) => Number(j.cout))))

const hauteur = (cout: string) => (maximum.value ? (Number(cout) / maximum.value) * 100 : 0)
</script>

<template>
  <p class="text-sm text-muted-foreground">Jour le plus cher : {{ dollars(maximum) }}</p>
  <div aria-hidden="true" class="flex h-48 items-stretch gap-1">
    <div
      v-for="jour in jours"
      :key="jour.jour"
      class="flex min-w-0 flex-1 flex-col items-center gap-1"
      :title="`${dateDuJour(jour.jour)} : ${dollars(jour.cout)}`"
    >
      <div class="flex w-full flex-1 items-end border-b">
        <div
          data-barre
          class="w-full rounded-t-sm bg-chart-3"
          :style="{ height: `${hauteur(jour.cout)}%` }"
        />
      </div>
      <span class="text-xs text-muted-foreground">{{ jour.jour.slice(8) }}</span>
    </div>
  </div>
  <details>
    <summary class="cursor-pointer text-sm underline underline-offset-4">
      Voir les valeurs en tableau
    </summary>
    <Table class="mt-2">
      <TableCaption class="sr-only">Coût de l’IA par jour</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Jour</TableHead>
          <TableHead class="text-right">Appels</TableHead>
          <TableHead class="text-right">Erreurs</TableHead>
          <TableHead class="text-right">Coût</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="jour in jours" :key="jour.jour">
          <TableHead scope="row">{{ dateDuJour(jour.jour) }}</TableHead>
          <TableCell class="text-right">{{ nombre(jour.appels) }}</TableCell>
          <TableCell class="text-right">{{ nombre(jour.erreurs) }}</TableCell>
          <TableCell class="text-right">{{ dollars(jour.cout) }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </details>
</template>
