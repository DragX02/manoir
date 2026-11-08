<script setup lang="ts">
import { Bot, Skull } from '@lucide/vue'

import { Card, CardContent, CardTitle } from '@/components/ui/card'

const avertissements = [
  {
    icone: Skull,
    titre: 'Contenu gore explicite, 18+',
    texte:
      'Le Manoir Valcourt contient des scènes de violence et de gore explicites. Réservé aux adultes (18+).',
  },
  {
    icone: Bot,
    titre: 'Propulsé par IA',
    texte:
      "Les textes sont générés par une intelligence artificielle : ils peuvent être parfois imprécis et aucun résultat n'est garanti. La solution de chaque énigme, elle, est fabriquée et vérifiée par le code.",
  },
]
</script>

<template>
  <section
    id="avertissements"
    aria-labelledby="titre-avertissements"
    class="scroll-mt-16 border-t border-border"
  >
    <div class="mx-auto max-w-4xl px-4 py-16">
      <h2 id="titre-avertissements" class="text-center text-3xl font-semibold sm:text-4xl">
        Avertissements
      </h2>

      <div class="mt-10 grid gap-6 md:grid-cols-2">
        <Card
          v-for="avertissement in avertissements"
          :key="avertissement.titre"
          class="border-sang"
        >
          <CardContent class="flex gap-4">
            <component
              :is="avertissement.icone"
              class="mt-1 size-7 shrink-0 text-sang-vif"
              aria-hidden="true"
            />
            <div>
              <CardTitle class="text-xl">{{ avertissement.titre }}</CardTitle>
              <p class="mt-2 text-muted-foreground">{{ avertissement.texte }}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  </section>
</template>
