<script setup lang="ts">
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { progression } from '@/data/produit'

// [1, 2, ..., niveauMax] : un niveau par marche de l'escalier.
const niveaux = Array.from({ length: progression.niveauMax }, (_, i) => i + 1)

// Hauteur d'une marche en rem : de plus en plus haute, du niveau 1 au dernier niveau.
function hauteur(niveau: number): string {
  return `${1.5 + niveau * 0.6}rem`
}
</script>

<template>
  <section
    id="progression"
    aria-labelledby="titre-progression"
    class="scroll-mt-16 border-t border-border"
  >
    <div class="mx-auto max-w-4xl px-4 py-20">
      <h2 id="titre-progression" class="text-center text-3xl font-semibold sm:text-4xl">
        Une progression à gravir
      </h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Gagne des points, monte de niveau, du niveau 1 au niveau {{ progression.niveauMax }}.
      </p>

      <!-- Escalier : les barres sont décoratives, le numéro du niveau est écrit dessous. -->
      <ol class="mt-12 flex items-end justify-center gap-1.5 sm:gap-3">
        <li v-for="niveau in niveaux" :key="niveau" class="flex flex-1 flex-col items-center gap-2">
          <span
            aria-hidden="true"
            class="w-full max-w-12 rounded-t-md bg-primary"
            :style="{ height: hauteur(niveau), opacity: 0.35 + niveau * 0.065 }"
          ></span>
          <span class="text-sm"> <span class="sr-only">Niveau </span>{{ niveau }} </span>
        </li>
      </ol>

      <ul class="mt-12 grid gap-4 md:grid-cols-2">
        <li>
          <Card class="h-full">
            <CardHeader>
              <CardTitle class="text-lg">
                {{ progression.reussitesParNiveau }} réussites par niveau
              </CardTitle>
              <CardDescription class="text-base">
                Résous {{ progression.reussitesParNiveau }} énigmes pour passer au niveau suivant.
              </CardDescription>
            </CardHeader>
          </Card>
        </li>
        <li>
          <Card class="h-full">
            <CardHeader>
              <CardTitle class="text-lg">
                {{ progression.indicesParEnigme }} indices par énigme
              </CardTitle>
              <CardDescription class="text-base">
                Moins tu utilises d’indices, plus tu gagnes de points.
              </CardDescription>
            </CardHeader>
          </Card>
        </li>
      </ul>
    </div>
  </section>
</template>
