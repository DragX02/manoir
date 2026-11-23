<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import BandeauVerification from '@/components/compte/BandeauVerification.vue'
import EnteteJoueur from '@/components/compte/EnteteJoueur.vue'
import FormulaireEmail from '@/components/compte/FormulaireEmail.vue'
import FormulaireMotDePasse from '@/components/compte/FormulaireMotDePasse.vue'
import FormulairePseudo from '@/components/compte/FormulairePseudo.vue'
import SuppressionCompte from '@/components/compte/SuppressionCompte.vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()

const inscritLe = computed(() =>
  session.utilisateur
    ? new Date(session.utilisateur.inscrit_le).toLocaleDateString('fr-FR', { dateStyle: 'long' })
    : '',
)
</script>

<template>
  <main v-if="session.utilisateur" class="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-10">
    <EnteteJoueur />
    <BandeauVerification />

    <div class="flex flex-col gap-2">
      <p class="text-sm text-muted-foreground">
        <RouterLink to="/dashboard" class="underline-offset-4 hover:underline">
          Tableau de bord
        </RouterLink>
        / Mon compte
      </p>
      <h1 class="text-4xl font-semibold">Mon compte</h1>
    </div>

    <Card aria-labelledby="titre-infos" role="region">
      <CardHeader>
        <CardTitle id="titre-infos" class="text-2xl">Mes informations</CardTitle>
      </CardHeader>
      <CardContent>
        <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-[max-content_1fr]">
          <dt class="text-muted-foreground">Pseudo</dt>
          <dd>{{ session.utilisateur.pseudo }}</dd>
          <dt class="text-muted-foreground">Adresse e-mail</dt>
          <dd class="flex flex-wrap items-center gap-2">
            {{ session.utilisateur.email }}
            <Badge v-if="session.utilisateur.email_verifie" variant="secondary">Vérifiée</Badge>
            <Badge v-else variant="outline">Non vérifiée</Badge>
          </dd>
          <dt class="text-muted-foreground">Inscrit le</dt>
          <dd>{{ inscritLe }}</dd>
          <template v-if="session.utilisateur.est_admin">
            <dt class="text-muted-foreground">Rôle</dt>
            <dd><Badge>Administrateur</Badge></dd>
          </template>
        </dl>
      </CardContent>
    </Card>

    <FormulairePseudo />
    <FormulaireEmail />
    <FormulaireMotDePasse />
    <SuppressionCompte />
  </main>
</template>
