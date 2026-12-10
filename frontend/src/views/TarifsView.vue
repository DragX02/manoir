<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'

import CartesPaliers from '@/components/tarifs/CartesPaliers.vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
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
import { euros, lireTarifs } from '@/lib/tarifs'
import { useSource } from '@/lib/useSource'

const tarifs = useSource(lireTarifs)

onMounted(tarifs.charger)
</script>

<template>
  <main class="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-10">
    <header class="flex flex-col gap-3">
      <p class="text-sm text-muted-foreground">
        <RouterLink to="/" class="underline-offset-4 hover:underline">Accueil</RouterLink>
        / Tarifs
      </p>
      <h1 class="text-4xl font-semibold">Tarifs</h1>
      <p class="text-muted-foreground">
        Chaque palier fixe un nombre de générations IA par 24 heures. Les prix viennent des coûts
        réellement mesurés dans le journal des appels.
      </p>
      <p>
        <Badge variant="outline" class="border-bougie px-3 py-1 text-sm text-bougie">
          Maquette : aucun paiement réel pour l’instant
        </Badge>
      </p>
    </header>

    <p v-if="tarifs.erreur" role="alert" class="text-destructive">
      Les tarifs ne sont pas disponibles pour le moment.
    </p>
    <p v-else-if="!tarifs.donnees" role="status" class="text-muted-foreground">Chargement…</p>

    <template v-else>
      <CartesPaliers :paliers="tarifs.donnees.paliers" />

      <Card role="region" aria-labelledby="titre-calcul">
        <CardHeader>
          <h2 id="titre-calcul" class="text-2xl font-semibold">Comment les prix sont calculés</h2>
          <CardDescription>
            Sur les {{ tarifs.donnees.jours }} derniers jours :
            {{ nombre(tarifs.donnees.appels_mesures) }} appels payants mesurés.
          </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-6">
          <dl class="grid gap-4 sm:grid-cols-2">
            <div>
              <dt class="text-sm text-muted-foreground">Coût moyen d’une génération IA</dt>
              <dd class="text-2xl font-semibold">{{ euros(tarifs.donnees.cout_appel) }}</dd>
            </div>
            <div>
              <dt class="text-sm text-muted-foreground">Coût moyen d’un étage du donjon</dt>
              <dd class="text-2xl font-semibold">
                {{
                  tarifs.donnees.cout_etage === null
                    ? 'Pas encore mesuré'
                    : euros(tarifs.donnees.cout_etage)
                }}
              </dd>
            </div>
          </dl>

          <Table>
            <TableCaption>
              Pire cas : un joueur qui utilise tout son quota chaque jour pendant 30 jours.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Palier</TableHead>
                <TableHead class="text-right">Quota par 24 h</TableHead>
                <TableHead class="text-right">Coût IA maximum par mois</TableHead>
                <TableHead class="text-right">Prix par mois</TableHead>
                <TableHead class="text-right">Marge minimum</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow v-for="palier in tarifs.donnees.paliers" :key="palier.code">
                <TableHead scope="row">{{ palier.nom }}</TableHead>
                <TableCell class="text-right">{{ nombre(palier.quota_jour) }}</TableCell>
                <TableCell class="text-right">{{ euros(palier.cout_max_mois) }}</TableCell>
                <TableCell class="text-right">{{ euros(palier.prix) }}</TableCell>
                <TableCell class="text-right">{{ euros(palier.marge) }}</TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <p class="text-sm text-muted-foreground">
            Coût maximum = quota × 30 jours × coût moyen d’une génération. Les coûts sont mesurés en
            dollars par OpenRouter et convertis au taux de {{ tarifs.donnees.taux_usd_eur }}. Le
            palier gratuit est financé par les paliers payants.
          </p>
        </CardContent>
      </Card>
    </template>
  </main>
</template>
