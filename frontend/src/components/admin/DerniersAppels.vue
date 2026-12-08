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
import { dateHeure, dollars, duree, libelle, nombre, nomErreur } from '@/lib/formats'
import type { Appel } from '@/lib/tableauAdmin'

defineProps<{ appels: Appel[] }>()
</script>

<template>
  <Table>
    <TableCaption class="sr-only">Derniers appels à l’IA</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Date</TableHead>
        <TableHead>Usage</TableHead>
        <TableHead>Modèle</TableHead>
        <TableHead class="text-right">Jetons</TableHead>
        <TableHead class="text-right">Coût</TableHead>
        <TableHead class="text-right">Durée</TableHead>
        <TableHead>Résultat</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="appel in appels" :key="appel.id">
        <TableCell>{{ dateHeure(appel.cree_le) }}</TableCell>
        <TableCell>{{ libelle(appel.usage) }}</TableCell>
        <TableCell>{{ appel.modele }}</TableCell>
        <TableCell class="text-right">{{ nombre(appel.jetons) }}</TableCell>
        <TableCell class="text-right">{{ dollars(appel.cout) }}</TableCell>
        <TableCell class="text-right">{{ duree(appel.duree_ms) }}</TableCell>
        <TableCell>
          <Badge v-if="appel.succes" variant="secondary">Réussi</Badge>
          <Badge v-else variant="outline">{{ nomErreur(appel.erreur) }}</Badge>
        </TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
