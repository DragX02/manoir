<script setup lang="ts">
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { nombre } from '@/lib/formats'
import type { Stock } from '@/lib/tableauAdmin'

defineProps<{ stock: Stock }>()
</script>

<template>
  <dl class="flex flex-wrap gap-x-8 gap-y-2">
    <div class="flex gap-2">
      <dt class="text-muted-foreground">Thèmes visibles</dt>
      <dd class="font-semibold">{{ nombre(stock.themes_visibles) }}</dd>
    </div>
    <div class="flex gap-2">
      <dt class="text-muted-foreground">Thèmes masqués</dt>
      <dd class="font-semibold">{{ nombre(stock.themes_masques) }}</dd>
    </div>
  </dl>
  <Table>
    <TableCaption class="sr-only">Énigmes disponibles par type</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Type d’énigme</TableHead>
        <TableHead class="text-right">Disponibles</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="enigme in stock.enigmes" :key="enigme.type">
        <TableHead scope="row">{{ enigme.nom }}</TableHead>
        <TableCell class="text-right">{{ nombre(enigme.disponibles) }}</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
