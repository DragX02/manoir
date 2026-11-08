<script setup lang="ts">
import { Check } from '@lucide/vue'
import { RouterLink } from 'vue-router'

import { Button } from '@/components/ui/button'

// CHIFFRES PROVISOIRES : à recalculer plus tard sur les coûts réels observés.
// Pour changer un tarif, il suffit de modifier ce tableau.
const paliers = [
  {
    nom: 'Free',
    prix: 'Gratuit',
    toursParJour: 20,
    avantages: ['Accès à tout le manoir', 'Énigmes, combats et inventaire complets'],
    misEnAvant: false,
  },
  {
    nom: 'Pro',
    prix: 'Prix à définir',
    toursParJour: 200,
    avantages: ['Accès à tout le manoir', 'Beaucoup plus de tours IA pour jouer plus longtemps'],
    misEnAvant: true,
  },
]
</script>

<template>
  <section id="tarifs" aria-labelledby="titre-tarifs" class="scroll-mt-16 border-t border-border">
    <div class="mx-auto max-w-4xl px-4 py-20">
      <h2 id="titre-tarifs" class="text-center text-3xl font-semibold sm:text-4xl">Tarifs</h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Chaque action que vous écrivez consomme un tour IA. Le nombre de tours par jour dépend de
        votre formule.
      </p>
      <p class="mt-4 text-center">
        <span
          class="inline-block rounded-full border border-bougie px-3 py-1 text-sm text-bougie"
        >
          Chiffres provisoires
        </span>
      </p>

      <div class="mt-10 grid gap-6 md:grid-cols-2">
        <article
          v-for="palier in paliers"
          :key="palier.nom"
          class="flex flex-col rounded-lg border bg-card p-6"
          :class="palier.misEnAvant ? 'border-primary' : 'border-border'"
        >
          <h3 class="text-2xl font-semibold">{{ palier.nom }}</h3>
          <p class="mt-1 text-muted-foreground">{{ palier.prix }}</p>

          <p class="mt-6">
            <span class="text-4xl font-semibold">{{ palier.toursParJour }}</span>
            <span class="text-muted-foreground"> tours IA par jour</span>
          </p>

          <ul class="mt-6 flex-1 space-y-2">
            <li v-for="avantage in palier.avantages" :key="avantage" class="flex gap-2">
              <Check class="mt-1 size-4 shrink-0 text-sang-vif" aria-hidden="true" />
              <span>{{ avantage }}</span>
            </li>
          </ul>

          <!-- Pro n'est pas encore en vente : bouton désactivé en attendant. -->
          <Button v-if="!palier.misEnAvant" as-child class="mt-8">
            <RouterLink to="/inscription">Jouer gratuitement</RouterLink>
          </Button>
          <Button v-else class="mt-8" variant="outline" disabled>Bientôt disponible</Button>
        </article>
      </div>

      <p class="mt-6 text-center text-sm text-muted-foreground">
        Les tarifs et les quotas affichés sont indicatifs et seront ajustés selon les coûts réels.
      </p>
    </div>
  </section>
</template>
