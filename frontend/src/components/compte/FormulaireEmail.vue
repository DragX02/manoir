<script setup lang="ts">
import { ref } from 'vue'

import ChampFormulaire from '@/components/auth/ChampFormulaire.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useEnvoi } from '@/lib/useEnvoi'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const { enCours, erreurs, succes, envoyer } = useEnvoi()

const email = ref('')
const motDePasse = ref('')

async function enregistrer() {
  const reussi = await envoyer(
    () => session.changerEmail(email.value, motDePasse.value),
    'Adresse modifiée. Un lien de confirmation vient d’être envoyé à la nouvelle adresse.',
  )
  if (reussi) {
    email.value = ''
    motDePasse.value = ''
  }
}
</script>

<template>
  <Card aria-labelledby="titre-email" role="region">
    <CardHeader>
      <CardTitle id="titre-email" class="text-2xl">Adresse e-mail</CardTitle>
      <CardDescription>
        Tu devras confirmer la nouvelle adresse grâce à un lien envoyé par e-mail.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <form class="flex flex-col gap-4" novalidate @submit.prevent="enregistrer">
        <ChampFormulaire
          id="nouvel-email"
          v-model="email"
          label="Nouvelle adresse e-mail"
          type="email"
          autocomplete="email"
          :desactive="enCours"
          :erreurs="erreurs.email"
        />
        <ChampFormulaire
          id="email-mot-de-passe"
          v-model="motDePasse"
          label="Mot de passe actuel"
          type="password"
          autocomplete="current-password"
          :desactive="enCours"
          :erreurs="erreurs.password"
        />
        <p v-if="erreurs.general" role="alert" class="text-destructive">
          {{ erreurs.general.join(' ') }}
        </p>
        <p v-if="succes" role="status" class="text-muted-foreground">{{ succes }}</p>
        <Button type="submit" class="self-start" :disabled="enCours">Changer d’adresse</Button>
      </form>
    </CardContent>
  </Card>
</template>
