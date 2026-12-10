<script setup lang="ts">
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { dollars, nombre, nomPalier, pourcent } from '@/lib/formats'
import type { Consommation } from '@/lib/tableauAdmin'

defineProps<{ consommation: Consommation }>()
</script>

<template>
  <Table>
    <TableCaption class="sr-only">Joueurs les plus actifs sur 24 heures</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Joueur</TableHead>
        <TableHead>Palier</TableHead>
        <TableHead class="text-right">Appels</TableHead>
        <TableHead class="text-right">Coût</TableHead>
        <TableHead>Quota</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="joueur in consommation.joueurs" :key="joueur.pseudo">
        <TableHead scope="row">{{ joueur.pseudo }}</TableHead>
        <TableCell>
          {{ nomPalier(joueur.palier) }}
          <span class="text-muted-foreground"
            >({{ nombre(consommation.quotas[joueur.palier] ?? consommation.quota) }})</span
          >
        </TableCell>
        <TableCell class="text-right">{{ nombre(joueur.appels) }}</TableCell>
        <TableCell class="text-right">{{ dollars(joueur.cout) }}</TableCell>
        <TableCell>
          <div class="flex items-center gap-2">
            <div aria-hidden="true" class="h-2 w-24 overflow-hidden rounded-full bg-secondary">
              <div
                class="h-full bg-chart-3"
                :style="{ width: `${Math.min(joueur.part_quota, 1) * 100}%` }"
              />
            </div>
            <span>{{ pourcent(joueur.part_quota) }}</span>
            <Badge v-if="joueur.part_quota >= 1">Atteint</Badge>
            <Badge v-else-if="joueur.part_quota >= 0.8" variant="outline">Proche</Badge>
          </div>
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
