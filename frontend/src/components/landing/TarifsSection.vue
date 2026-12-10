<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink } from 'vue-router'

import CartesPaliers from '@/components/tarifs/CartesPaliers.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { lireTarifs } from '@/lib/tarifs'
import { useSource } from '@/lib/useSource'

const tarifs = useSource(lireTarifs)

onMounted(tarifs.charger)
</script>

<template>
  <section id="tarifs" aria-labelledby="titre-tarifs" class="scroll-mt-16 border-t border-border">
    <div class="mx-auto max-w-5xl px-4 py-20">
      <h2 id="titre-tarifs" class="text-center text-3xl font-semibold sm:text-4xl">Tarifs</h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Trois paliers, liés au nombre de générations IA par période de 24 heures : énigmes, thèmes,
        étages du donjon, monstres et objets.
      </p>
      <p class="mt-4 text-center">
        <Badge variant="outline" class="border-bougie px-3 py-1 text-sm text-bougie">
          Maquette : aucun paiement réel pour l’instant
        </Badge>
      </p>

      <div class="mt-10">
        <CartesPaliers v-if="tarifs.donnees" :paliers="tarifs.donnees.paliers" />
        <p v-else-if="tarifs.erreur" role="alert" class="text-center text-muted-foreground">
          Les tarifs ne sont pas disponibles pour le moment.
        </p>
        <p v-else role="status" class="text-center text-muted-foreground">Chargement…</p>
      </div>

      <p class="mt-10 text-center">
        <Button as-child variant="outline">
          <RouterLink to="/tarifs">Voir le calcul des prix</RouterLink>
        </Button>
      </p>
    </div>
  </section>
</template>
