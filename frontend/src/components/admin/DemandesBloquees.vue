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
import { dateHeure, libelle } from '@/lib/formats'
import type { DemandeBloquee } from '@/lib/tableauAdmin'

defineProps<{ demandes: DemandeBloquee[] }>()
</script>

<template>
  <Table>
    <TableCaption class="sr-only">Demandes bloquées récentes</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Date</TableHead>
        <TableHead>Source</TableHead>
        <TableHead>Raison</TableHead>
        <TableHead>Joueur</TableHead>
        <TableHead>Texte</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow v-for="demande in demandes" :key="demande.id">
        <TableCell>{{ dateHeure(demande.cree_le) }}</TableCell>
        <TableCell>{{ libelle(demande.source) }}</TableCell>
        <TableCell>{{ libelle(demande.raison) }}</TableCell>
        <TableCell>{{ demande.pseudo ?? 'Compte supprimé ou anonyme' }}</TableCell>
        <TableCell class="min-w-64 break-all whitespace-normal">{{ demande.texte }}</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</template>
