<script setup lang="ts">
import { ref } from 'vue'

import { Button } from '@/components/ui/button'
import { ErreurApi } from '@/lib/api'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()

const enCours = ref(false)
const envoye = ref(false)
const erreur = ref('')

async function renvoyer() {
  enCours.value = true
  envoye.value = false
  erreur.value = ''
  try {
    await session.renvoyerVerification()
    envoye.value = true
  } catch (e) {
    erreur.value = e instanceof ErreurApi ? e.message : 'Le serveur ne répond pas.'
  } finally {
    enCours.value = false
  }
}
</script>

<template>
  <!-- Rappel tant que l'adresse e-mail n'est pas confirmée. -->
  <section
    v-if="session.utilisateur && !session.utilisateur.email_verifie"
    aria-label="Vérification de l’adresse e-mail"
    class="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
  >
    <p>
      Confirme ton adresse e-mail : un lien t’a été envoyé à
      <strong>{{ session.utilisateur.email }}</strong
      >.
    </p>
    <div class="flex flex-wrap items-center gap-3">
      <Button variant="outline" size="sm" :disabled="enCours" @click="renvoyer">
        Renvoyer le lien
      </Button>
      <p v-if="envoye" role="status" class="text-sm text-muted-foreground">
        Lien renvoyé. Pense à regarder tes courriers indésirables.
      </p>
      <p v-if="erreur" role="alert" class="text-sm text-destructive">{{ erreur }}</p>
    </div>
  </section>
</template>
