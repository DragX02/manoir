<script setup lang="ts">
import { Bot, Cog, Shuffle, Zap } from '@lucide/vue'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { progression } from '@/data/produit'

import DemoLeviers from './DemoLeviers.vue'

const roles = [
  {
    icone: Cog,
    titre: 'Le code décide',
    texte:
      'Il fabrique le mécanisme de l’énigme et sa solution, puis vérifie ta réponse. Une énigme a toujours une solution.',
  },
  {
    icone: Bot,
    titre: 'L’IA habille',
    texte: `Elle écrit le titre, le texte d’ambiance, les noms, les ${progression.indicesParEnigme} indices et le texte de victoire.`,
  },
]

const atouts = [
  {
    icone: Zap,
    texte: 'Les énigmes sont préparées à l’avance : elles s’affichent instantanément.',
  },
  {
    icone: Shuffle,
    texte: 'Tu ne retombes jamais sur une énigme que tu as déjà résolue.',
  },
]
</script>

<template>
  <section
    id="principe"
    aria-labelledby="titre-principe"
    class="scroll-mt-16 border-t border-border"
  >
    <div class="mx-auto max-w-5xl px-4 py-20">
      <h2 id="titre-principe" class="text-center text-3xl font-semibold sm:text-4xl">
        Le code décide, l’IA habille
      </h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Ton navigateur ne reçoit jamais la solution : c’est le serveur qui vérifie ta réponse.
      </p>

      <div class="mt-12 grid gap-6 md:grid-cols-2">
        <Card v-for="role in roles" :key="role.titre">
          <CardHeader>
            <component :is="role.icone" class="size-7 text-sang-vif" aria-hidden="true" />
            <CardTitle class="mt-2 text-xl">{{ role.titre }}</CardTitle>
          </CardHeader>
          <CardContent>
            <p class="text-muted-foreground">{{ role.texte }}</p>
          </CardContent>
        </Card>
      </div>

      <ul class="mt-6 grid gap-4 md:grid-cols-2">
        <li v-for="atout in atouts" :key="atout.texte" class="flex gap-3">
          <component
            :is="atout.icone"
            class="mt-1 size-5 shrink-0 text-bougie"
            aria-hidden="true"
          />
          <span>{{ atout.texte }}</span>
        </li>
      </ul>

      <div class="mt-12">
        <DemoLeviers />
      </div>
    </div>
  </section>
</template>
