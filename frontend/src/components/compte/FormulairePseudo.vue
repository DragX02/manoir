<script setup lang="ts">
import { ref } from 'vue'

import ChampFormulaire from '@/components/auth/ChampFormulaire.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useEnvoi } from '@/lib/useEnvoi'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const { enCours, erreurs, succes, envoyer } = useEnvoi()

const pseudo = ref(session.utilisateur?.pseudo ?? '')

function enregistrer() {
  return envoyer(() => session.changerPseudo(pseudo.value), 'Pseudo mis à jour.')
}
</script>

<template>
  <Card aria-labelledby="titre-pseudo" role="region">
    <CardHeader>
      <CardTitle id="titre-pseudo" class="text-2xl">Pseudo</CardTitle>
    </CardHeader>
    <CardContent>
      <form class="flex flex-col gap-4" novalidate @submit.prevent="enregistrer">
        <ChampFormulaire
          id="pseudo"
          v-model="pseudo"
          label="Pseudo"
          autocomplete="nickname"
          :maxlength="30"
          :desactive="enCours"
          :erreurs="erreurs.pseudo"
        />
        <p v-if="erreurs.general" role="alert" class="text-destructive">
          {{ erreurs.general.join(' ') }}
        </p>
        <p v-if="succes" role="status" class="text-muted-foreground">{{ succes }}</p>
        <Button type="submit" class="self-start" :disabled="enCours">Enregistrer</Button>
      </form>
    </CardContent>
  </Card>
</template>
