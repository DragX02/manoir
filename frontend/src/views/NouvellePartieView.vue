<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import MentionIA from '@/components/MentionIA.vue'
import ApercuTheme from '@/components/partie/ApercuTheme.vue'
import ChoixTypes from '@/components/partie/ChoixTypes.vue'
import { ErreurApi } from '@/lib/api'
import { PALETTE_DEFAUT, variablesPalette } from '@/lib/palette'
import { creerPartie, listerTypesEnigmes, type CategorieEnigmes } from '@/lib/parties'
import { listerThemes, obtenirTheme, type Theme } from '@/lib/themes'
import { useSessionStore } from '@/stores/session'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

const categories = ref<CategorieEnigmes[]>([])
const themes = ref<Theme[]>([])
const theme = ref<Theme | null>(null)
const selection = ref<string[]>([])
const idee = ref('')
const chargement = ref(true)
const generation = ref(false)
const lancement = ref(false)
const nonConnecte = ref(false)
const erreur = ref('')

const total = computed(() => categories.value.reduce((n, c) => n + c.types.length, 0))
const peutLancer = computed(
  () => !!theme.value && selection.value.length > 0 && !lancement.value && !generation.value,
)
const style = computed(() => variablesPalette(theme.value?.palette ?? PALETTE_DEFAUT))
const resume = computed(() => {
  const nombre = selection.value.length
  const types = `${nombre} type${nombre > 1 ? 's' : ''} d’énigmes sur ${total.value}`
  return theme.value ? `${theme.value.nom} · ${types}` : types
})
const aide = computed(() => {
  if (!theme.value) return 'Choisis d’abord un thème.'
  if (!selection.value.length) return 'Coche au moins un type pour lancer la partie.'
  return 'Le jeu tire au hasard parmi ces types, 4 énigmes par niveau.'
})

function messageDe(e: unknown) {
  if (e instanceof ErreurApi) {
    if (e.statut === 401) {
      nonConnecte.value = true
      session.rafraichir()
    }
    return e.message
  }
  return 'Le serveur ne répond pas.'
}

async function charger() {
  try {
    const [types, existants] = await Promise.all([listerTypesEnigmes(), listerThemes()])
    categories.value = types
    selection.value = types.flatMap((c) => c.types.map((t) => t.id))
    themes.value = existants
    theme.value = existants[0] ?? null
  } catch (e) {
    erreur.value = messageDe(e)
  } finally {
    chargement.value = false
  }
}

async function demander(texte: string) {
  generation.value = true
  erreur.value = ''
  try {
    const resultat = await obtenirTheme(texte.trim())
    theme.value = resultat.theme
    if (!themes.value.some((t) => t.id === resultat.theme.id)) {
      themes.value = [resultat.theme, ...themes.value]
    }
    idee.value = ''
  } catch (e) {
    erreur.value = messageDe(e)
  } finally {
    generation.value = false
  }
}

async function lancer() {
  if (!theme.value || !peutLancer.value) return
  lancement.value = true
  erreur.value = ''
  try {
    const partie = await creerPartie(theme.value.id, selection.value)
    await router.push({ name: 'partie', params: { id: partie.id } })
  } catch (e) {
    erreur.value = messageDe(e)
  } finally {
    lancement.value = false
  }
}

onMounted(charger)
</script>

<template>
  <main :style="style" class="flex min-h-screen flex-col bg-(--p-fond) text-(--p-texte)">
    <section
      v-if="nonConnecte"
      role="alert"
      class="mx-auto my-auto flex max-w-md flex-col items-start gap-4 p-6"
    >
      <h1 class="font-serif text-3xl font-semibold">Nouvelle partie</h1>
      <p>Il faut être connecté pour lancer une partie.</p>
      <RouterLink
        :to="{ name: 'connexion', query: { redirection: route.fullPath } }"
        class="inline-flex h-11 items-center rounded-md bg-(--p-accent) px-5 font-semibold text-(--p-sur-accent)"
      >
        Se connecter
      </RouterLink>
    </section>

    <template v-else>
      <div class="mx-auto grid w-full max-w-7xl flex-1 gap-10 px-6 py-10 lg:grid-cols-[440px_1fr]">
        <div class="flex flex-col gap-6">
          <header class="flex flex-col gap-2">
            <p class="text-sm tracking-[0.18em] text-(--p-lueur) uppercase">
              Le Manoir Valcourt · Nouvelle partie
            </p>
            <h1 class="font-serif text-5xl leading-none font-semibold">Choisis ton cauchemar</h1>
            <p class="opacity-85">
              Un thème pour le décor, des types d’énigmes pour le jeu. Quatre réussites au même
              niveau ouvrent le niveau suivant, dans le même thème.
            </p>
          </header>

          <fieldset class="flex min-w-0 flex-col gap-3 rounded-lg border border-(--p-mur) p-4">
            <legend class="px-2 font-serif text-xl">Thème de la partie</legend>
            <form class="flex flex-col gap-2" @submit.prevent="demander(idee)">
              <label for="idee" class="text-sm opacity-85">Ton idée de thème</label>
              <div class="flex gap-2">
                <input
                  id="idee"
                  v-model="idee"
                  maxlength="120"
                  placeholder="une serre où poussent des cadavres"
                  :disabled="generation"
                  class="h-11 min-w-0 flex-1 rounded-md border border-(--p-mur) bg-(--p-panneau) px-3 font-serif text-lg outline-none focus-visible:ring-2 focus-visible:ring-(--p-lueur)"
                />
                <button
                  type="submit"
                  :disabled="generation || !idee.trim()"
                  class="h-11 rounded-md bg-(--p-accent) px-4 font-semibold text-(--p-sur-accent) disabled:opacity-50"
                >
                  Obtenir
                </button>
              </div>
            </form>
            <ul class="flex flex-wrap gap-2" aria-label="Thèmes déjà en base">
              <li v-for="existant in themes" :key="existant.id">
                <button
                  type="button"
                  :aria-pressed="existant.id === theme?.id"
                  class="min-h-11 rounded-full border border-(--p-mur) px-4 text-sm aria-pressed:border-(--p-accent) aria-pressed:bg-(--p-panneau)"
                  @click="theme = existant"
                >
                  {{ existant.nom }}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  :disabled="generation"
                  class="min-h-11 rounded-full border border-dashed border-(--p-mur) px-4 text-sm disabled:opacity-50"
                  @click="demander('')"
                >
                  Surprends-moi
                </button>
              </li>
            </ul>
            <p v-if="generation" role="status" class="font-serif text-lg">L’IA écrit le thème…</p>
            <p><MentionIA /></p>
          </fieldset>

          <ApercuTheme v-if="theme" :theme="theme" />
          <p v-else-if="!chargement" class="opacity-85">
            Aucun thème en base : écris une idée ou laisse l’IA te surprendre.
          </p>
        </div>

        <ChoixTypes v-model="selection" :categories="categories" />
      </div>

      <footer class="sticky bottom-0 border-t border-(--p-mur) bg-(--p-panneau) px-6 py-4">
        <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div class="flex flex-col">
            <p class="font-semibold">{{ resume }}</p>
            <p class="text-sm opacity-80">{{ aide }}</p>
            <p v-if="erreur" role="alert" class="text-sm text-red-300">{{ erreur }}</p>
          </div>
          <button
            type="button"
            :disabled="!peutLancer"
            class="h-12 rounded-md bg-(--p-accent) px-7 font-semibold text-(--p-sur-accent) disabled:opacity-50"
            @click="lancer"
          >
            {{ lancement ? 'L’IA prépare la première énigme…' : 'Lancer la partie' }}
          </button>
        </div>
      </footer>
    </template>
  </main>
</template>
