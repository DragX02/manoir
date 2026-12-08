<script setup lang="ts">
import { computed } from 'vue'

import { dollars, duree, nombre, pourcent } from '@/lib/formats'
import type { Resume } from '@/lib/tableauAdmin'

const props = defineProps<{ resume: Resume }>()

const periodes = computed(() => [
  { nom: '24 dernières heures', valeurs: props.resume.jour },
  { nom: '7 derniers jours', valeurs: props.resume.semaine },
  { nom: 'Depuis le début', valeurs: props.resume.total },
])
</script>

<template>
  <div class="grid gap-4 md:grid-cols-3">
    <section v-for="periode in periodes" :key="periode.nom" class="rounded-lg border p-4">
      <h3 class="text-sm text-muted-foreground">{{ periode.nom }}</h3>
      <p class="mt-1 text-3xl font-semibold">{{ dollars(periode.valeurs.cout) }}</p>
      <dl class="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        <dt class="text-muted-foreground">Appels</dt>
        <dd class="text-right">{{ nombre(periode.valeurs.appels) }}</dd>
        <dt class="text-muted-foreground">Taux d’erreur</dt>
        <dd class="text-right">{{ pourcent(periode.valeurs.taux_erreur) }}</dd>
        <dt class="text-muted-foreground">Jetons en entrée</dt>
        <dd class="text-right">{{ nombre(periode.valeurs.jetons_entree) }}</dd>
        <dt class="text-muted-foreground">Jetons en sortie</dt>
        <dd class="text-right">{{ nombre(periode.valeurs.jetons_sortie) }}</dd>
        <dt class="text-muted-foreground">Durée moyenne</dt>
        <dd class="text-right">{{ duree(periode.valeurs.duree_moyenne_ms) }}</dd>
      </dl>
    </section>
  </div>
</template>
