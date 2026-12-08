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
import { dollars, libelle, nombre, pourcent } from '@/lib/formats'
import type { Repartition } from '@/lib/tableauAdmin'

const props = defineProps<{ repartition: Repartition }>()

const tableaux = computed(() => [
  { titre: 'Par usage', colonne: 'Usage', groupes: props.repartition.usages },
  { titre: 'Par modèle', colonne: 'Modèle', groupes: props.repartition.modeles },
])
</script>

<template>
  <section v-for="tableau in tableaux" :key="tableau.titre" class="flex flex-col gap-2">
    <h3 class="font-semibold">{{ tableau.titre }}</h3>
    <Table>
      <TableCaption class="sr-only">Appels IA {{ tableau.titre.toLowerCase() }}</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{{ tableau.colonne }}</TableHead>
          <TableHead class="text-right">Appels</TableHead>
          <TableHead class="text-right">Jetons</TableHead>
          <TableHead class="text-right">Coût</TableHead>
          <TableHead class="text-right">Taux d’erreur</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="groupe in tableau.groupes" :key="groupe.nom">
          <TableHead scope="row">{{
            tableau.colonne === 'Usage' ? libelle(groupe.nom) : groupe.nom
          }}</TableHead>
          <TableCell class="text-right">{{ nombre(groupe.appels) }}</TableCell>
          <TableCell class="text-right">
            {{ nombre(groupe.jetons_entree + groupe.jetons_sortie) }}
          </TableCell>
          <TableCell class="text-right">{{ dollars(groupe.cout) }}</TableCell>
          <TableCell class="text-right">{{ pourcent(groupe.taux_erreur) }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </section>
</template>
