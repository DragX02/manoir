<script setup lang="ts">
import { BookOpen, PenLine, Scale } from '@lucide/vue'

const etapes = [
  {
    icone: PenLine,
    titre: "J'écris mon action",
    texte:
      "« J'ouvre le tiroir du bureau », « je brandis la dague vers la goule » : écrivez ce que vous voulez, avec vos mots, sans menu ni commande à apprendre.",
  },
  {
    icone: BookOpen,
    titre: "L'IA la raconte",
    texte:
      "L'IA comprend votre intention et la met en scène : elle décrit le geste, l'ambiance et ce que vous découvrez dans le manoir.",
  },
  {
    icone: Scale,
    titre: 'Le jeu applique les règles',
    texte:
      "L'IA ne calcule jamais les dégâts ni les résultats : c'est le jeu qui applique les règles. Chaque partie reste équitable et cohérente.",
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
        Trois temps, à chaque tour de jeu.
      </p>

      <ol class="mt-12 grid gap-6 md:grid-cols-3">
        <li
          v-for="(etape, index) in etapes"
          :key="etape.titre"
          class="rounded-lg border border-border bg-card p-6"
        >
          <div class="flex items-center gap-3">
            <span
              class="flex size-10 items-center justify-center rounded-full bg-primary text-lg font-semibold text-primary-foreground"
              aria-hidden="true"
            >
              {{ index + 1 }}
            </span>
            <component :is="etape.icone" class="size-6 text-sang-vif" aria-hidden="true" />
          </div>
          <h3 class="mt-4 text-xl font-semibold">{{ etape.titre }}</h3>
          <p class="mt-2 text-muted-foreground">{{ etape.texte }}</p>
        </li>
      </ol>
    </div>
  </section>
</template>
