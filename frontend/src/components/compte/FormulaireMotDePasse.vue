<script setup lang="ts">
import { ref } from 'vue'

import ChampFormulaire from '@/components/auth/ChampFormulaire.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useEnvoi } from '@/lib/useEnvoi'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const { enCours, erreurs, succes, envoyer } = useEnvoi()

const actuel = ref('')
const nouveau = ref('')

async function enregistrer() {
  const reussi = await envoyer(
    () => session.changerMotDePasse(actuel.value, nouveau.value),
    'Mot de passe modifié. Tes autres appareils ont été déconnectés.',
  )
  if (reussi) {
    actuel.value = ''
    nouveau.value = ''
  }
}
</script>

<template>
  <Card aria-labelledby="titre-mot-de-passe" role="region">
    <CardHeader>
      <CardTitle id="titre-mot-de-passe" class="text-2xl">Mot de passe</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="flex flex-col gap-4" novalidate @submit.prevent="enregistrer">
        <ChampFormulaire
          id="mot-de-passe-actuel"
          v-model="actuel"
          label="Mot de passe actuel"
          type="password"
          autocomplete="current-password"
          :desactive="enCours"
          :erreurs="erreurs.password_actuel"
        />
        <ChampFormulaire
          id="nouveau-mot-de-passe"
          v-model="nouveau"
          label="Nouveau mot de passe"
          type="password"
          autocomplete="new-password"
          :desactive="enCours"
          :erreurs="erreurs.nouveau_password"
        />
        <p v-if="erreurs.general" role="alert" class="text-destructive">
          {{ erreurs.general.join(' ') }}
        </p>
        <p v-if="succes" role="status" class="text-muted-foreground">{{ succes }}</p>
        <Button type="submit" class="self-start" :disabled="enCours">
          Changer de mot de passe
        </Button>
      </form>
    </CardContent>
  </Card>
</template>
