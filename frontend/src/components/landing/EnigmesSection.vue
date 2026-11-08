<script setup lang="ts">
import {
  Binary,
  Brain,
  Cog,
  Contrast,
  Drama,
  Eye,
  Flame,
  FlaskConical,
  Grid3x3,
  ListOrdered,
  Scale,
  Search,
  ScanSearch,
  SlidersVertical,
  Waypoints,
} from '@lucide/vue'
import type { Component } from 'vue'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { familles, nombreTypes, typesEnigmes } from '@/data/produit'

// Une icône par famille et une par type, choisies par `id` (voir src/data/produit.ts).
const iconesFamilles: Record<string, Component> = {
  visuelle: Eye,
  logique: Brain,
  mecanique: Cog,
}

const iconesTypes: Record<string, Component> = {
  'objet-cache': Search,
  differences: ScanSearch,
  taquin: Grid3x3,
  suite: ListOrdered,
  balance: Scale,
  recipients: FlaskConical,
  'code-deduit': Binary,
  'verite-mensonge': Drama,
  leviers: SlidersVertical,
  bougies: Flame,
  tuyaux: Waypoints,
  miroirs: Contrast,
}

// On regroupe les types par famille pour afficher une carte par famille.
const groupes = familles.map((famille) => ({
  ...famille,
  types: typesEnigmes.filter((type) => type.famille === famille.id),
}))
</script>

<template>
  <section id="enigmes" aria-labelledby="titre-enigmes" class="scroll-mt-16 border-t border-border">
    <div class="mx-auto max-w-6xl px-4 py-20">
      <h2 id="titre-enigmes" class="text-center text-3xl font-semibold sm:text-4xl">
        Jusqu’à {{ nombreTypes }} types d’énigmes
      </h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Trois familles pour varier les plaisirs : observer, raisonner ou manipuler. Elles se jouent
        sur ordinateur comme sur téléphone.
      </p>

      <div class="mt-12 grid gap-6 md:grid-cols-3">
        <Card v-for="groupe in groupes" :key="groupe.id">
          <CardHeader>
            <component
              :is="iconesFamilles[groupe.id]"
              class="size-7 text-sang-vif"
              aria-hidden="true"
            />
            <CardTitle class="mt-2 text-xl">{{ groupe.nom }}</CardTitle>
            <CardDescription class="text-base">{{ groupe.description }}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul class="space-y-3">
              <li v-for="type in groupe.types" :key="type.id" class="flex items-center gap-3">
                <component
                  :is="iconesTypes[type.id]"
                  class="size-5 shrink-0 text-bougie"
                  aria-hidden="true"
                />
                <span>{{ type.nom }}</span>
                <Badge v-if="type.bientot" variant="outline" class="text-muted-foreground">
                  Bientôt
                </Badge>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  </section>
</template>
