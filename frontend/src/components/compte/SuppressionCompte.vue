<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import ChampFormulaire from '@/components/auth/ChampFormulaire.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useEnvoi } from '@/lib/useEnvoi'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const router = useRouter()
const { enCours, erreurs, envoyer } = useEnvoi()

// La suppression est définitive : un premier clic ouvre la confirmation, le second supprime.
const confirmation = ref(false)
const motDePasse = ref('')

function annuler() {
  confirmation.value = false
  motDePasse.value = ''
  erreurs.value = {}
}

async function supprimer() {
  if (await envoyer(() => session.supprimerCompte(motDePasse.value))) {
    await router.push('/')
  }
}
</script>

<template>
  <Card aria-labelledby="titre-suppression" role="region" class="border-destructive/50">
    <CardHeader>
      <CardTitle id="titre-suppression" class="text-2xl">Supprimer mon compte</CardTitle>
      <CardDescription>
        Ton compte et toutes tes données seront effacés. Cette action est définitive.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <Button v-if="!confirmation" variant="destructive" @click="confirmation = true">
        Supprimer mon compte
      </Button>

      <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="supprimer">
        <ChampFormulaire
          id="suppression-mot-de-passe"
          v-model="motDePasse"
          label="Mot de passe, pour confirmer"
          type="password"
          autocomplete="current-password"
          :desactive="enCours"
          :erreurs="erreurs.password"
        />
        <p v-if="erreurs.general" role="alert" class="text-destructive">
          {{ erreurs.general.join(' ') }}
        </p>
        <div class="flex flex-wrap gap-3">
          <Button type="submit" variant="destructive" :disabled="enCours">
            Supprimer définitivement
          </Button>
          <Button type="button" variant="outline" :disabled="enCours" @click="annuler">
            Annuler
          </Button>
        </div>
      </form>
    </CardContent>
  </Card>
</template>
