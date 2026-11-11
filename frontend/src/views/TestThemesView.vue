<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import ThemeCarte from '@/components/themes/ThemeCarte.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ErreurApi } from '@/lib/api'
import { listerThemes, obtenirTheme, type ResultatTheme, type Theme } from '@/lib/themes'

const themes = ref<Theme[]>([])
const nonConnecte = ref(false)
const idee = ref('')
const enCours = ref(false)
const resultat = ref<ResultatTheme | null>(null)
const duree = ref(0)
const erreur = ref('')

function messageDe(e: unknown) {
  if (e instanceof ErreurApi) {
    if (e.statut === 401) nonConnecte.value = true
    return e.categorie ? `${e.message} (${e.categorie}, ${e.statut})` : `${e.message} (${e.statut})`
  }
  return 'Le serveur ne répond pas.'
}

async function charger() {
  try {
    themes.value = await listerThemes()
  } catch (e) {
    erreur.value = messageDe(e)
  }
}

async function demander(texte: string) {
  enCours.value = true
  erreur.value = ''
  resultat.value = null
  const debut = performance.now()
  try {
    resultat.value = await obtenirTheme(texte.trim())
    duree.value = Math.round(performance.now() - debut)
    await charger()
  } catch (e) {
    erreur.value = messageDe(e)
  } finally {
    enCours.value = false
  }
}

onMounted(charger)
</script>

<template>
  <main class="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10">
    <header class="flex flex-col gap-2">
      <p class="text-sm text-muted-foreground">
        <RouterLink to="/" class="underline-offset-4 hover:underline">Accueil</RouterLink> / Test
      </p>
      <h1 class="text-4xl font-semibold">Génération de thèmes</h1>
      <p class="narration text-muted-foreground">
        Une idée déjà connue renvoie le thème enregistré, sans appel à l’IA. Une idée nouvelle est
        confiée à DeepSeek, puis enregistrée.
      </p>
    </header>

    <section
      v-if="nonConnecte"
      role="alert"
      class="flex flex-col items-start gap-3 rounded-xl border border-border p-6"
    >
      <p>Il faut être connecté pour utiliser cette page.</p>
      <Button as-child>
        <RouterLink :to="{ name: 'connexion', query: { redirection: '/test/themes' } }">
          Se connecter
        </RouterLink>
      </Button>
    </section>

    <form v-else class="flex flex-col gap-3" @submit.prevent="demander(idee)">
      <label for="idee" class="font-medium">Idée de thème (facultatif)</label>
      <input
        id="idee"
        v-model="idee"
        maxlength="120"
        placeholder="une crypte de comtesse, un hôpital abandonné…"
        :disabled="enCours"
        class="h-10 rounded-md border border-input bg-background px-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div class="flex flex-wrap gap-3">
        <Button type="submit" :disabled="enCours || !idee.trim()">Obtenir le thème</Button>
        <Button type="button" variant="outline" :disabled="enCours" @click="demander('')">
          Surprends-moi
        </Button>
      </div>
    </form>

    <p v-if="enCours" role="status" class="narration">DeepSeek écrit le thème…</p>
    <p v-if="erreur && !nonConnecte" role="alert" class="text-destructive">{{ erreur }}</p>

    <section v-if="resultat" aria-labelledby="titre-resultat" class="flex flex-col gap-3">
      <h2 id="titre-resultat" class="text-2xl font-semibold">Résultat</h2>
      <p class="flex flex-wrap items-center gap-2">
        <Badge v-if="resultat.nouveau">Nouveau, généré par l’IA</Badge>
        <Badge v-else variant="secondary">Déjà en base, aucun appel IA</Badge>
        <span class="text-sm text-muted-foreground">{{ duree }} ms</span>
      </p>
      <ThemeCarte :theme="resultat.theme" ouvert />
    </section>

    <section v-if="!nonConnecte" aria-labelledby="titre-liste" class="flex flex-col gap-4">
      <h2 id="titre-liste" class="text-2xl font-semibold">
        Thèmes enregistrés ({{ themes.length }})
      </h2>
      <p v-if="!themes.length" class="text-muted-foreground">Aucun thème pour l’instant.</p>
      <ul class="grid gap-6 md:grid-cols-2">
        <li v-for="theme in themes" :key="theme.id">
          <ThemeCarte :theme="theme" />
        </li>
      </ul>
    </section>

    <p class="text-sm text-muted-foreground">Contenu généré par IA.</p>
  </main>
</template>
