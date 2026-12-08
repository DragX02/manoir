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
import { nombre, nomErreur } from '@/lib/formats'
import type { CategorieErreur, Resume } from '@/lib/tableauAdmin'

defineProps<{ resume: Resume }>()

const categories: CategorieErreur[] = ['delai', 'panne', 'credit', 'inexploitable', 'format']
</script>

<template>
  <Table>
    <TableCaption class="sr-only">Erreurs de l’IA par catégorie</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Catégorie</TableHead>
        <TableHead class="text-right">24 h</TableHead>
        <TableHead class="text-right">7 j</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="categorie in categories" :key="categorie">
        <TableHead scope="row">{{ nomErreur(categorie) }}</TableHead>
        <TableCell class="text-right">{{ nombre(resume.erreurs_jour[categorie]) }}</TableCell>
        <TableCell class="text-right">{{ nombre(resume.erreurs_semaine[categorie]) }}</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
