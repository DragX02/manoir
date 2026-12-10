<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import EditeurApparence from '@/components/personnages/EditeurApparence.vue'
import ScenePersonnage from '@/components/personnages/ScenePersonnage.vue'
import { Button } from '@/components/ui/button'
import { apparenceAuHasard, normaliserApparence, type Apparence } from '@/donjon/apparence'
import { ORIGINES, type Origine } from '@/donjon/origines'
import { CLASSES, ORDRE_CLASSES, type Classe } from '@/donjon/regles'
import { tenueDeDepart } from '@/donjon/tenue'
import type { ListePersonnages, Personnage } from '@/donjon/types'
import { ErreurApi } from '@/lib/api'
import { changerApparence, creerPersonnage, listerPersonnages } from '@/lib/donjon'
import { useDonjonStore } from '@/stores/donjon'

const route = useRoute()
const router = useRouter()
const donjon = useDonjonStore()

const liste = ref<ListePersonnages | null>(null)
const classe = ref<Classe>('guerrier')
const pseudo = ref('')
const origine = ref<Origine>('egare')
const apparence = ref<Apparence>(apparenceAuHasard('guerrier', Math.floor(Math.random() * 1e9)))
const onglet = ref<'corps' | 'visage' | 'tete'>('corps')
const zoom = ref(1)
const occupe = ref(false)
const erreur = ref('')
const aide = ref(false)
const scene = ref<InstanceType<typeof ScenePersonnage> | null>(null)

const idEdite = computed(() => {
  const id = Number(route.query.id)
  return Number.isInteger(id) && id > 0 ? id : null
})
const edite = computed<Personnage | null>(
  () => liste.value?.personnages.find((p) => p.id === idEdite.value) ?? null,
)
const cadrage = computed(() => (onglet.value === 'corps' ? 'corps' : 'visage'))
const tenue = computed(() => {
  const depart = tenueDeDepart(classe.value)
  if (onglet.value === 'corps') return depart
  return { ...depart, tete: undefined }
})
const pseudoValide = computed(() => /^[\p{L}\p{N}_-]{3,20}$/u.test(pseudo.value.trim()))
const placesLibres = computed(() =>
  liste.value ? Math.max(0, liste.value.max - liste.value.personnages.length) : 0,
)
const plafond = computed(() => liste.value?.plafond ?? liste.value?.max ?? 3)
const parPlace = computed(() => liste.value?.etages_par_place ?? 10)
const reussis = computed(() => liste.value?.etages_reussis ?? 0)
const verrouillees = computed(() => Math.max(0, plafond.value - (liste.value?.max ?? 0)))
const versProchaine = computed(() => reussis.value % parPlace.value)

type Place =
  | { genre: 'occupee'; personnage: Personnage }
  | { genre: 'libre' }
  | { genre: 'verrouillee'; rang: number }

const places = computed<Place[]>(() => {
  if (!liste.value) return []
  return [
    ...liste.value.personnages.map((personnage) => ({ genre: 'occupee' as const, personnage })),
    ...Array.from({ length: placesLibres.value }, () => ({ genre: 'libre' as const })),
    ...Array.from({ length: verrouillees.value }, (_, rang) => ({
      genre: 'verrouillee' as const,
      rang,
    })),
  ]
})

watch(classe, (c) => {
  apparence.value = normaliserApparence(c, apparence.value)
})

function decaler(sens: number) {
  if (edite.value) return
  const i = ORDRE_CLASSES.indexOf(classe.value)
  const n = ORDRE_CLASSES.length
  classe.value = ORDRE_CLASSES[(i + sens + n) % n]!
}

function zoomer(sens: number) {
  zoom.value = Math.min(1.6, Math.max(0.55, zoom.value - sens * 0.15))
}

function surMolette(e: WheelEvent) {
  e.preventDefault()
  zoomer(e.deltaY < 0 ? 1 : -1)
}

function surTouche(e: KeyboardEvent) {
  const cible = e.target instanceof HTMLElement ? e.target : null
  if (cible?.closest('input, textarea, select')) return
  if (e.key === 'ArrowLeft') decaler(-1)
  else if (e.key === 'ArrowRight') decaler(1)
  else if (e.key === 'Escape') router.push({ name: 'personnages' })
}

function messageDe(e: unknown, defaut: string) {
  return e instanceof ErreurApi ? e.message : defaut
}

async function charger() {
  try {
    liste.value = await listerPersonnages()
    if (edite.value) {
      classe.value = edite.value.classe
      apparence.value = normaliserApparence(
        edite.value.classe,
        edite.value.apparence,
        edite.value.id,
      )
    }
  } catch (e) {
    erreur.value = messageDe(e, 'Impossible de charger tes personnages.')
  }
}

async function valider() {
  occupe.value = true
  erreur.value = ''
  try {
    if (edite.value) {
      await changerApparence(edite.value.id, apparence.value)
      router.push({ name: 'personnages' })
      return
    }
    if (!pseudoValide.value) return
    await Promise.all([
      creerPersonnage(pseudo.value.trim(), classe.value, apparence.value, origine.value),
      scene.value?.celebrer(),
    ])
    donjon.oublier()
    router.push({ name: 'donjon' })
  } catch (e) {
    erreur.value = messageDe(e, 'Le personnage n’a pas pu être enregistré.')
  } finally {
    occupe.value = false
  }
}

onMounted(() => {
  charger()
  window.addEventListener('keydown', surTouche)
})

onBeforeUnmount(() => window.removeEventListener('keydown', surTouche))
</script>

<template>
  <main
    class="fixed inset-0 z-40 grid grid-cols-1 bg-[#0b0908] lg:grid-cols-[17rem_1fr_23rem]"
    aria-labelledby="titre-creation"
  >
    <aside
      class="flex flex-col gap-4 overflow-y-auto border-b p-4 lg:border-r lg:border-b-0"
      aria-label="Classes et places"
    >
      <RouterLink :to="{ name: 'personnages' }" class="text-sm text-muted-foreground underline"
        >← Mes personnages</RouterLink
      >
      <h1 id="titre-creation" class="text-2xl font-semibold">
        {{ edite ? `Apparence de ${edite.pseudo}` : 'Nouveau personnage' }}
      </h1>

      <section aria-labelledby="titre-classes" class="flex flex-col gap-2">
        <h2 id="titre-classes" class="text-sm text-muted-foreground">Classe</h2>
        <button
          v-for="id in ORDRE_CLASSES"
          :key="id"
          type="button"
          class="flex flex-col rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:opacity-40"
          :class="classe === id ? 'border-2 bg-white/5' : 'hover:bg-white/5'"
          :style="{ borderColor: classe === id ? CLASSES[id].couleur : undefined }"
          :aria-pressed="classe === id"
          :disabled="!!edite && classe !== id"
          @click="classe = id"
        >
          <span class="font-semibold" :style="{ color: CLASSES[id].couleur }">{{
            CLASSES[id].nom
          }}</span>
          <span class="text-muted-foreground">{{ CLASSES[id].role }}</span>
        </button>
      </section>

      <section aria-labelledby="titre-places" class="flex flex-col gap-2">
        <h2 id="titre-places" class="text-sm text-muted-foreground">
          Places : {{ liste?.personnages.length ?? 0 }} / {{ liste?.max ?? '…' }}
        </h2>
        <ul class="flex flex-col gap-1.5" data-testid="places">
          <li
            v-for="(place, i) in places"
            :key="i"
            class="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
            :class="place.genre === 'verrouillee' ? 'border-dashed text-muted-foreground' : ''"
          >
            <template v-if="place.genre === 'occupee'">
              <span class="flex-1 truncate">{{ place.personnage.pseudo }}</span>
              <span :style="{ color: CLASSES[place.personnage.classe].couleur }">{{
                CLASSES[place.personnage.classe].nom
              }}</span>
            </template>
            <template v-else-if="place.genre === 'libre'">
              <span class="flex-1">Place libre</span>
            </template>
            <template v-else>
              <span class="flex-1">Place verrouillée</span>
              <span class="tabular-nums">{{
                place.rang === 0 ? `${versProchaine} / ${parPlace}` : `${parPlace} étages`
              }}</span>
            </template>
          </li>
        </ul>
        <Button
          v-if="verrouillees > 0"
          variant="outline"
          size="sm"
          :aria-expanded="aide"
          @click="aide = !aide"
          >+ Débloquer une place</Button
        >
        <p v-if="aide && verrouillees > 0" class="text-sm text-muted-foreground" role="note">
          Chaque tranche de {{ parPlace }} étages réussis (labyrinthe terminé : boss battu et sortie
          trouvée), tous personnages confondus, débloque une place, jusqu’à {{ plafond }}. Encore
          {{ parPlace - versProchaine }} étage(s) pour la prochaine.
        </p>
      </section>
    </aside>

    <section
      class="relative min-h-[50vh] overflow-hidden"
      aria-label="Aperçu du héros"
      @wheel="surMolette"
    >
      <ScenePersonnage
        ref="scene"
        :classe="classe"
        :graine="edite?.id"
        :apparence="apparence"
        :tenue="tenue"
        :cadrage="cadrage"
        :zoom="zoom"
        libre
      >
        <button
          v-if="!edite"
          type="button"
          class="absolute top-1/2 left-3 grid size-11 -translate-y-1/2 place-items-center rounded-full border bg-black/50 text-xl hover:bg-black/70"
          aria-label="Classe précédente"
          @click.stop="decaler(-1)"
        >
          ‹
        </button>
        <button
          v-if="!edite"
          type="button"
          class="absolute top-1/2 right-3 grid size-11 -translate-y-1/2 place-items-center rounded-full border bg-black/50 text-xl hover:bg-black/70"
          aria-label="Classe suivante"
          @click.stop="decaler(1)"
        >
          ›
        </button>
        <div class="absolute right-3 bottom-3 flex flex-col gap-2">
          <button
            type="button"
            class="grid size-10 place-items-center rounded-full border bg-black/50 text-lg hover:bg-black/70"
            aria-label="Zoomer"
            @click.stop="zoomer(1)"
          >
            +
          </button>
          <button
            type="button"
            class="grid size-10 place-items-center rounded-full border bg-black/50 text-lg hover:bg-black/70"
            aria-label="Dézoomer"
            @click.stop="zoomer(-1)"
          >
            −
          </button>
        </div>
        <p
          class="pointer-events-none absolute inset-x-0 bottom-4 text-center text-2xl font-semibold"
          aria-live="polite"
        >
          {{ edite?.pseudo ?? (pseudo.trim() || CLASSES[classe].nom) }}
        </p>
      </ScenePersonnage>
    </section>

    <aside class="flex flex-col gap-4 overflow-y-auto border-t p-4 lg:border-t-0 lg:border-l">
      <label v-if="!edite" class="flex flex-col gap-1 text-sm">
        Pseudo
        <input
          v-model="pseudo"
          maxlength="20"
          autocomplete="off"
          class="h-10 rounded-md border bg-background px-3 text-base"
          aria-describedby="regle-pseudo"
        />
        <span id="regle-pseudo" class="text-xs text-muted-foreground"
          >3 à 20 caractères : lettres, chiffres, - ou _.</span
        >
      </label>
      <fieldset v-if="!edite" class="flex flex-col gap-1.5 text-sm">
        <legend class="mb-1">
          Origine <span class="text-muted-foreground">(change ton histoire)</span>
        </legend>
        <label
          v-for="o in ORIGINES"
          :key="o.id"
          class="flex cursor-pointer items-start gap-2 rounded-md border px-2 py-1.5"
          :class="origine === o.id ? 'border-amber-500' : ''"
        >
          <input v-model="origine" type="radio" name="origine" :value="o.id" class="mt-1" />
          <span>
            <strong>{{ o.nom }}</strong>
            <span class="block text-xs text-muted-foreground">{{ o.texte }}</span>
          </span>
        </label>
      </fieldset>
      <EditeurApparence v-model="apparence" v-model:onglet="onglet" :classe="classe" />
      <p class="text-xs text-muted-foreground">
        Fais glisser le héros pour le tourner, molette ou +/− pour zoomer, ←/→ pour changer de
        classe, Échap pour quitter.
      </p>
      <p v-if="erreur" role="alert" class="text-sm text-destructive">{{ erreur }}</p>
      <p v-if="!edite && liste && placesLibres === 0" class="text-sm text-muted-foreground">
        Toutes tes places sont prises.
      </p>
      <Button
        class="mt-auto"
        :disabled="occupe || (!edite && (!pseudoValide || placesLibres === 0))"
        @click="valider"
        >{{ edite ? 'Enregistrer l’apparence' : 'Créer et descendre' }}</Button
      >
    </aside>
  </main>
</template>
