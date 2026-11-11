<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import logo from '@/assets/marque/logo.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const router = useRouter()

const inscritLe = computed(() =>
  session.utilisateur
    ? new Date(session.utilisateur.inscrit_le).toLocaleDateString('fr-FR', { dateStyle: 'long' })
    : '',
)

async function seDeconnecter() {
  try {
    await session.seDeconnecter()
  } catch {
    // Le serveur n'a pas répondu : le store a déjà oublié le joueur, on retourne à l'accueil.
  }
  await router.push('/')
}
</script>

<template>
  <main v-if="session.utilisateur" class="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
    <header class="flex items-center justify-between gap-4">
      <RouterLink to="/" aria-label="Le Manoir Valcourt, accueil">
        <img :src="logo" alt="Le Manoir" width="287" height="64" class="h-9 w-auto" />
      </RouterLink>
      <Button variant="outline" size="sm" @click="seDeconnecter">Se déconnecter</Button>
    </header>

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

    <Card aria-labelledby="titre-compte" role="region">
      <CardHeader>
        <CardTitle id="titre-compte" class="text-2xl">Mon compte</CardTitle>
      </CardHeader>
      <CardContent>
        <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-[max-content_1fr]">
          <dt class="text-muted-foreground">Pseudo</dt>
          <dd>{{ session.utilisateur.pseudo }}</dd>
          <dt class="text-muted-foreground">Adresse e-mail</dt>
          <dd>{{ session.utilisateur.email }}</dd>
          <dt class="text-muted-foreground">Inscrit le</dt>
          <dd>{{ inscritLe }}</dd>
          <template v-if="session.utilisateur.est_admin">
            <dt class="text-muted-foreground">Rôle</dt>
            <dd><Badge>Administrateur</Badge></dd>
          </template>
        </dl>
      </CardContent>
    </Card>
  </main>
</template>
