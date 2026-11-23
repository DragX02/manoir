<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'

import ChampFormulaire from '@/components/auth/ChampFormulaire.vue'
import { Button } from '@/components/ui/button'
import { useEnvoi } from '@/lib/useEnvoi'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const { enCours, erreurs, envoyer } = useEnvoi()

const email = ref('')
const envoye = ref(false)

async function demander() {
  envoye.value = await envoyer(() => session.demanderReinitialisation(email.value))
}
</script>

<template>
  <main class="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-10">
    <header class="flex flex-col gap-2">
      <p class="text-sm text-muted-foreground">
        <RouterLink to="/connexion" class="underline-offset-4 hover:underline"
          >Connexion</RouterLink
        >
      </p>
      <h1 class="text-4xl font-semibold">Mot de passe oublié</h1>
      <p class="narration text-muted-foreground">
        Donne l’adresse de ton compte : tu recevras un lien pour choisir un nouveau mot de passe.
      </p>
    </header>

    <!-- Même message que le compte existe ou non : on ne révèle pas qui est inscrit. -->
    <section
      v-if="envoye"
      role="status"
      class="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
    >
      <p>
        Si un compte existe avec l’adresse <strong>{{ email }}</strong
        >, un e-mail vient d’être envoyé. Le lien est valable 1 heure.
      </p>
      <p class="text-sm text-muted-foreground">
        Rien reçu ? Regarde tes courriers indésirables, ou réessaie dans quelques minutes.
      </p>
    </section>

    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="demander">
      <ChampFormulaire
        id="email"
        v-model="email"
        label="Adresse e-mail"
        type="email"
        autocomplete="email"
        :desactive="enCours"
        :erreurs="erreurs.email"
      />
      <p v-if="erreurs.general" role="alert" class="text-destructive">
        {{ erreurs.general.join(' ') }}
      </p>
      <Button type="submit" :disabled="enCours">Envoyer le lien</Button>
    </form>
  </main>
</template>
