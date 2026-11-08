<script setup lang="ts">
import { Check } from '@lucide/vue'
import { RouterLink } from 'vue-router'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { offres } from '@/data/produit'
</script>

<template>
  <section id="tarifs" aria-labelledby="titre-tarifs" class="scroll-mt-16 border-t border-border">
    <div class="mx-auto max-w-5xl px-4 py-20">
      <h2 id="titre-tarifs" class="text-center text-3xl font-semibold sm:text-4xl">Tarifs</h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Trois offres, liées au nombre d’énigmes que tu peux jouer par période de 24 heures.
      </p>
      <p class="mt-4 text-center">
        <Badge variant="outline" class="border-bougie px-3 py-1 text-sm text-bougie">
          Maquette : aucun paiement réel pour l’instant
        </Badge>
      </p>

      <!-- Les valeurs viennent de src/data/produit.ts ; `null` s'affiche « à définir ». -->
      <ul class="mt-10 grid gap-6 md:grid-cols-3">
        <li v-for="(offre, index) in offres" :key="offre.id">
          <Card class="h-full">
            <CardHeader>
              <CardTitle class="text-2xl">{{ offre.nom ?? `Offre ${index + 1}` }}</CardTitle>
              <CardDescription class="text-base">
                {{ offre.prix ?? 'Prix à définir' }}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p class="flex gap-2">
                <Check class="mt-1 size-4 shrink-0 text-sang-vif" aria-hidden="true" />
                <span>
                  <template v-if="offre.quotaEnigmes24h !== null">
                    {{ offre.quotaEnigmes24h }} énigmes par 24 h
                  </template>
                  <template v-else>Quota d’énigmes à définir</template>
                </span>
              </p>
            </CardContent>
          </Card>
        </li>
      </ul>

      <p class="mt-10 text-center">
        <Button as-child variant="outline">
          <RouterLink to="/tarifs">Voir les offres</RouterLink>
        </Button>
      </p>
    </div>
  </section>
</template>
