<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import ChampFormulaire from '@/components/auth/ChampFormulaire.vue'
import { Button } from '@/components/ui/button'
import { erreursDe } from '@/lib/erreursFormulaire'
import { destinationApresConnexion } from '@/lib/redirection'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const email = ref('')
const motDePasse = ref('')
const enCours = ref(false)
const erreurs = ref<Record<string, string[]>>({})

async function envoyer() {
  enCours.value = true
  erreurs.value = {}
  try {
    await session.seConnecter(email.value, motDePasse.value)
    await router.push(destinationApresConnexion(route.query.redirection))
  } catch (e) {
    erreurs.value = erreursDe(e)
  } finally {
    enCours.value = false
  }
}
</script>

<template>
  <main class="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-10">
    <header class="flex flex-col gap-2">
      <p class="text-sm text-muted-foreground">
        <RouterLink to="/" class="underline-offset-4 hover:underline">Accueil</RouterLink>
      </p>
      <h1 class="text-4xl font-semibold">Connexion</h1>
      <p class="narration text-muted-foreground">Le manoir t’attend, retrouve ta partie.</p>
    </header>

    <form class="flex flex-col gap-4" novalidate @submit.prevent="envoyer">
      <ChampFormulaire
        id="email"
        v-model="email"
        label="Adresse e-mail"
        type="email"
        autocomplete="email"
        :desactive="enCours"
        :erreurs="erreurs.email"
      />
      <ChampFormulaire
        id="mot-de-passe"
        v-model="motDePasse"
        label="Mot de passe"
        type="password"
        autocomplete="current-password"
        :desactive="enCours"
        :erreurs="erreurs.password"
      />
      <RouterLink
        to="/mot-de-passe-oublie"
        class="self-start text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Mot de passe oublié ?
      </RouterLink>
      <p v-if="erreurs.general" role="alert" class="text-destructive">
        {{ erreurs.general.join(' ') }}
      </p>
      <Button type="submit" :disabled="enCours">Se connecter</Button>
    </form>

    <p class="text-sm text-muted-foreground">
      Pas encore de compte ?
      <RouterLink
        :to="{ name: 'inscription', query: route.query }"
        class="text-foreground underline underline-offset-4"
      >
        S’inscrire
      </RouterLink>
    </p>
  </main>
</template>
