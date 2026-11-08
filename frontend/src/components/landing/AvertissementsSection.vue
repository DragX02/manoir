<script setup lang="ts">
import { Bot, Skull } from '@lucide/vue'

const avertissements = [
  {
    icone: Skull,
    titre: 'Contenu gore explicite',
    texte:
      'Le Manoir Valcourt contient des scènes de violence et de gore explicites. Public averti uniquement.',
  },
  {
    icone: Bot,
    titre: 'Propulsé par IA',
    texte:
      "Les récits sont générés par une intelligence artificielle : les réponses peuvent être parfois imprécises et aucun résultat n'est garanti.",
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
        <article
          v-for="avertissement in avertissements"
          :key="avertissement.titre"
          class="flex gap-4 rounded-lg border border-sang bg-card p-6"
        >
          <component
            :is="avertissement.icone"
            class="mt-1 size-7 shrink-0 text-sang-vif"
            aria-hidden="true"
          />
          <div>
            <h3 class="text-xl font-semibold">{{ avertissement.titre }}</h3>
            <p class="mt-2 text-muted-foreground">{{ avertissement.texte }}</p>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
