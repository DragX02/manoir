<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import ChampFormulaire from '@/components/auth/ChampFormulaire.vue'
import { Button } from '@/components/ui/button'
import { useEnvoi } from '@/lib/useEnvoi'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const session = useSessionStore()
const { enCours, erreurs, envoyer } = useEnvoi()

const uid = computed(() => (typeof route.query.uid === 'string' ? route.query.uid : ''))
const jeton = computed(() => (typeof route.query.jeton === 'string' ? route.query.jeton : ''))

const motDePasse = ref('')
const modifie = ref(false)

// Le serveur répond 400 quand le lien est faux, expiré ou déjà utilisé : on le dit, et on propose un nouveau lien.
const lienInvalide = computed(() => !uid.value || !jeton.value || !!erreurs.value.general)

async function enregistrer() {
  modifie.value = await envoyer(() =>
    session.reinitialiserMotDePasse(uid.value, jeton.value, motDePasse.value),
  )
}
</script>

<template>
  <main class="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-10">
    <header class="flex flex-col gap-2">
      <h1 class="text-4xl font-semibold">Nouveau mot de passe</h1>
    </header>

    <section v-if="modifie" role="status" class="flex flex-col gap-4">
      <p class="narration">Ton mot de passe est modifié. Tu peux maintenant te connecter.</p>
      <Button as-child class="self-start">
        <RouterLink to="/connexion">Se connecter</RouterLink>
      </Button>
    </section>

    <section v-else-if="lienInvalide" class="flex flex-col gap-4">
      <p role="alert" class="text-destructive">
        {{ erreurs.general?.join(' ') ?? 'Ce lien est invalide ou a expiré.' }}
      </p>
      <p class="text-muted-foreground">Fais une nouvelle demande pour recevoir un autre lien.</p>
      <Button as-child class="self-start">
        <RouterLink to="/mot-de-passe-oublie">Demander un nouveau lien</RouterLink>
      </Button>
    </section>

    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="enregistrer">
      <ChampFormulaire
        id="nouveau-mot-de-passe"
        v-model="motDePasse"
        label="Nouveau mot de passe"
        type="password"
        autocomplete="new-password"
        :desactive="enCours"
        :erreurs="erreurs.nouveau_password"
      />
      <Button type="submit" :disabled="enCours">Enregistrer</Button>
    </form>
  </main>
</template>
