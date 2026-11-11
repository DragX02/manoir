<script setup lang="ts">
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

    <Card aria-labelledby="titre-parties" role="region">
      <CardHeader>
        <CardTitle id="titre-parties" class="text-2xl">Mes parties</CardTitle>
        <CardDescription>Tu n’as pas encore de partie en cours.</CardDescription>
      </CardHeader>
      <CardContent class="flex flex-wrap items-center gap-3">
        <Button disabled>Jouer</Button>
        <span class="text-sm text-muted-foreground">Les parties arrivent bientôt.</span>
      </CardContent>
    </Card>
  </main>
</template>
