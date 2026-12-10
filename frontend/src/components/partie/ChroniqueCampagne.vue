<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Histoire } from '@/donjon/types'
import { lireCampagne } from '@/lib/donjon'

const campagne = ref<Histoire | null>(null)
const chargee = ref(false)

const NOMS_FINS = { redemption: 'Rédemption', pacte: 'Le pacte', evasion: 'L’évasion' }

onMounted(async () => {
  try {
    campagne.value = (await lireCampagne()).campagne
  } catch {
    campagne.value = null
  } finally {
    chargee.value = true
  }
})
</script>

<template>
  <Card aria-labelledby="titre-chronique" role="region" class="lg:col-span-2">
    <CardHeader>
      <CardTitle id="titre-chronique">Chronique</CardTitle>
      <CardDescription>
        Chaque descente raconte une histoire en dix chapitres, écrite pour ton héros. Le début et la
        fin sont communs ; le chemin entre les deux dépend de tes choix.
      </CardDescription>
    </CardHeader>
    <CardContent class="flex flex-col gap-3 text-sm">
      <p v-if="chargee && !campagne" class="text-muted-foreground">
        Ton histoire commence au premier étage.
      </p>
      <template v-else-if="campagne">
        <p>
          <span class="text-amber-300">Saison {{ campagne.saison }}</span> ·
          <span class="italic">{{ campagne.mystere }}</span>
        </p>
        <p class="text-muted-foreground">
          Clémence {{ campagne.penchant.misericorde }} · Ambition {{ campagne.penchant.ambition }}
        </p>
        <ol class="flex flex-col gap-2" aria-label="Chapitres joués">
          <li v-for="c in campagne.chroniques" :key="c.etage" class="rounded-md border px-3 py-2">
            <strong>{{ c.titre }}</strong>
            <span class="block text-muted-foreground">{{ c.resume }}</span>
          </li>
        </ol>
        <p v-if="!campagne.chroniques.length" class="text-muted-foreground">
          Aucun chapitre terminé pour l’instant.
        </p>
        <div v-if="campagne.fin" class="rounded-md border border-amber-500 px-3 py-2">
          <strong>Fin : {{ NOMS_FINS[campagne.fin.fin] }}</strong>
          <span v-if="campagne.coupable" class="block">Coupable : {{ campagne.coupable }}</span>
          <p class="italic">{{ campagne.fin.texte }}</p>
        </div>
      </template>
    </CardContent>
  </Card>
</template>
