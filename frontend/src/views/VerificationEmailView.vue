<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { Button } from '@/components/ui/button'
import { ErreurApi } from '@/lib/api'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const session = useSessionStore()

const etat = ref<'attente' | 'reussi' | 'echec'>('attente')
const message = ref('')

onMounted(async () => {
  const jeton = route.query.jeton
  if (typeof jeton !== 'string' || !jeton) {
    etat.value = 'echec'
    message.value = 'Ce lien est invalide ou a expiré.'
    return
  }
  try {
    await session.confirmerEmail(jeton)
    etat.value = 'reussi'
  } catch (e) {
    etat.value = 'echec'
    message.value = e instanceof ErreurApi ? e.message : 'Le serveur ne répond pas.'
  }
})
</script>

<template>
  <main
    class="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-6 px-4 text-center"
  >
    <h1 class="text-4xl font-semibold">Vérification de l’e-mail</h1>

    <p v-if="etat === 'attente'" role="status" class="narration">Vérification en cours…</p>

    <template v-else-if="etat === 'reussi'">
      <p role="status" class="narration">Ton adresse e-mail est confirmée. Merci !</p>
      <Button as-child>
        <RouterLink :to="session.utilisateur ? '/dashboard' : '/connexion'">
          {{ session.utilisateur ? 'Aller au tableau de bord' : 'Se connecter' }}
        </RouterLink>
      </Button>
    </template>

    <template v-else>
      <p role="alert" class="text-destructive">{{ message }}</p>
      <p class="text-muted-foreground">
        Connecte-toi pour recevoir un nouveau lien depuis ton tableau de bord.
      </p>
      <Button as-child>
        <RouterLink :to="session.utilisateur ? '/dashboard' : '/connexion'">
          {{ session.utilisateur ? 'Aller au tableau de bord' : 'Se connecter' }}
        </RouterLink>
      </Button>
    </template>
  </main>
</template>
