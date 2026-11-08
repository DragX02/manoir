<script setup lang="ts">
import { Lightbulb, Palette, Puzzle, Trophy } from '@lucide/vue'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { nombreTypes, progression } from '@/data/produit'

// Les chiffres viennent de src/data/produit.ts : on ne les écrit pas ici.
const etapes = [
  {
    icone: Palette,
    titre: 'Choisis ton thème',
    texte:
      'La crypte de la comtesse, ou un thème déjà proposé. L’IA s’en sert pour habiller toutes tes énigmes.',
  },
  {
    icone: Puzzle,
    titre: 'Choisis tes énigmes',
    texte: `Jusqu’à ${nombreTypes} types, en trois familles : visuelles, logiques ou mécaniques. Prends ceux qui te plaisent.`,
  },
  {
    icone: Lightbulb,
    titre: 'Résous, avec des indices',
    texte: `Chaque énigme offre ${progression.indicesParEnigme} indices. Moins tu en utilises, plus tu gagnes de points.`,
  },
  {
    icone: Trophy,
    titre: 'Gagne des points, monte de niveau',
    texte: `Réussis ${progression.reussitesParNiveau} énigmes pour passer au niveau suivant, jusqu’au niveau ${progression.niveauMax}.`,
  },
]
</script>

<template>
  <section id="comment-ca-marche" aria-labelledby="titre-comment-ca-marche" class="scroll-mt-16">
    <div class="mx-auto max-w-6xl px-4 py-20">
      <h2 id="titre-comment-ca-marche" class="text-center text-3xl font-semibold sm:text-4xl">
        Comment ça marche
      </h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Quatre temps, de l’idée à la victoire.
      </p>

      <ol class="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <li v-for="(etape, index) in etapes" :key="etape.titre">
          <Card class="h-full">
            <CardHeader>
              <div class="flex items-center gap-3">
                <span
                  class="flex size-10 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground"
                  aria-hidden="true"
                >
                  {{ index + 1 }}
                </span>
                <component :is="etape.icone" class="size-6 text-sang-vif" aria-hidden="true" />
              </div>
              <CardTitle class="mt-2 text-xl">{{ etape.titre }}</CardTitle>
            </CardHeader>
            <CardContent>
              <p class="text-muted-foreground">{{ etape.texte }}</p>
            </CardContent>
          </Card>
        </li>
      </ol>
    </div>
  </section>
</template>
