<script setup lang="ts">
import { RouterLink } from 'vue-router'

import BandeauVerification from '@/components/compte/BandeauVerification.vue'
import EnteteJoueur from '@/components/compte/EnteteJoueur.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
</script>

<template>
  <main v-if="session.utilisateur" class="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
    <EnteteJoueur />
    <BandeauVerification />

    <div class="flex flex-col gap-2">
      <h1 class="text-4xl font-semibold">Bienvenue, {{ session.utilisateur.pseudo }}</h1>
      <p class="narration text-muted-foreground">Le manoir t’attend. Choisis ton thème et entre.</p>
    </div>

    <Card aria-labelledby="titre-jouer" role="region">
      <CardHeader>
        <CardTitle id="titre-jouer" class="text-2xl">Jouer</CardTitle>
        <CardDescription>
          Choisis un thème et des types d’énigmes, l’IA prépare ta partie.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button as-child>
          <RouterLink :to="{ name: 'nouvelle-partie' }">Nouvelle partie</RouterLink>
        </Button>
      </CardContent>
    </Card>

    <Card aria-labelledby="titre-donjon" role="region">
      <CardHeader>
        <CardTitle id="titre-donjon" class="text-2xl">Le donjon</CardTitle>
        <CardDescription>
          Labyrinthe 3D généré par les agents : jusqu’à 3 personnages, chacun avec son pseudo, sa
          classe et son sac.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button as-child variant="outline">
          <RouterLink :to="{ name: 'personnages' }">Choisir mon personnage</RouterLink>
        </Button>
      </CardContent>
    </Card>
  </main>
</template>
