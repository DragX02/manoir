<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import EnteteJoueur from '@/components/compte/EnteteJoueur.vue'
import ScenePersonnage from '@/components/personnages/ScenePersonnage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CLASSES, ORDRE_CLASSES, type Classe } from '@/donjon/regles'
import type { Personnage } from '@/donjon/types'
import { ErreurApi } from '@/lib/api'
import { choisirPersonnage, listerPersonnages, supprimerPersonnage } from '@/lib/donjon'
import { useDonjonStore } from '@/stores/donjon'

const router = useRouter()
const donjon = useDonjonStore()

const personnages = ref<Personnage[]>([])
const max = ref(3)
const chargement = ref(true)
const occupe = ref(false)
const erreur = ref('')
const classe = ref<Classe>('guerrier')
const aSupprimer = ref<number | null>(null)
const selection = ref<number | null>(null)
const scene = ref<InstanceType<typeof ScenePersonnage> | null>(null)
const etages = ref({ reussis: 0, parPlace: 10, plafond: 3 })

const choisi = computed(() => personnages.value.find((p) => p.id === selection.value) ?? null)
const classeAffichee = computed<Classe>(() => choisi.value?.classe ?? classe.value)
const titreScene = computed(() => choisi.value?.pseudo ?? CLASSES[classeAffichee.value].nom)
const verrouillees = computed(() => Math.max(0, etages.value.plafond - max.value))

function voirCreation(c: Classe) {
  selection.value = null
  classe.value = c
}

function decaler(sens: number) {
  if (choisi.value) {
    const i = personnages.value.findIndex((p) => p.id === selection.value)
    const n = personnages.value.length
    selection.value = personnages.value[(i + sens + n) % n]!.id
    return
  }
  const i = ORDRE_CLASSES.indexOf(classeAffichee.value)
  const n = ORDRE_CLASSES.length
  voirCreation(ORDRE_CLASSES[(i + sens + n) % n]!)
}

function surTouche(e: KeyboardEvent) {
  const cible = e.target instanceof HTMLElement ? e.target : null
  if (cible?.closest('input, textarea, select')) return
  if (e.key === 'ArrowLeft') decaler(-1)
  else if (e.key === 'ArrowRight') decaler(1)
  else if (e.key === 'Escape') scene.value?.passer()
}

const placesLibres = computed(() => Math.max(0, max.value - personnages.value.length))

function messageDe(e: unknown, defaut: string) {
  return e instanceof ErreurApi ? e.message : defaut
}

async function charger() {
  chargement.value = true
  erreur.value = ''
  try {
    const liste = await listerPersonnages()
    personnages.value = liste.personnages
    max.value = liste.max
    etages.value = {
      reussis: liste.etages_reussis ?? 0,
      parPlace: liste.etages_par_place ?? 10,
      plafond: liste.plafond ?? liste.max,
    }
    if (!personnages.value.some((p) => p.id === selection.value)) {
      selection.value = liste.actif ?? personnages.value[0]?.id ?? null
    }
  } catch (e) {
    erreur.value = messageDe(e, 'Impossible de charger tes personnages.')
  } finally {
    chargement.value = false
  }
}

async function jouer(personnage: Personnage) {
  occupe.value = true
  erreur.value = ''
  selection.value = personnage.id
  try {
    await Promise.all([choisirPersonnage(personnage.id), scene.value?.celebrer()])
    donjon.oublier()
    router.push({ name: 'donjon' })
  } catch (e) {
    erreur.value = messageDe(e, 'Impossible de choisir ce personnage.')
  } finally {
    occupe.value = false
  }
}

async function supprimer(personnage: Personnage) {
  occupe.value = true
  erreur.value = ''
  try {
    await supprimerPersonnage(personnage.id)
    aSupprimer.value = null
    if (donjon.profil?.id === personnage.id) donjon.oublier()
    await charger()
  } catch (e) {
    erreur.value = messageDe(e, 'Suppression impossible.')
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
  <main class="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
    <EnteteJoueur />
    <div class="flex flex-col gap-2">
      <h1 class="text-4xl font-semibold">Mes personnages</h1>
      <p class="narration text-muted-foreground">
        Jusqu’à {{ max }} personnages, chacun avec son pseudo, sa classe, son niveau et son sac. La
        cinématique d’arrivée n’est jouée qu’à la première descente d’un personnage.
      </p>
    </div>

    <section
      aria-label="Aperçu du personnage"
      class="relative h-[clamp(320px,48vh,480px)] overflow-hidden rounded-xl border bg-black/40"
    >
      <ScenePersonnage
        v-if="!chargement"
        ref="scene"
        :classe="classeAffichee"
        :graine="choisi?.id"
        :apparence="choisi?.apparence"
        libre
      >
        <div
          class="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 p-4 text-center"
        >
          <p class="text-3xl font-semibold" aria-live="polite">{{ titreScene }}</p>
          <p class="text-sm">
            <span :style="{ color: CLASSES[classeAffichee].couleur }">{{
              CLASSES[classeAffichee].nom
            }}</span>
            <span class="text-muted-foreground"> · {{ CLASSES[classeAffichee].role }}</span>
            <span v-if="choisi" class="text-muted-foreground"> · niveau {{ choisi.niveau }}</span>
          </p>
        </div>
        <template v-if="!choisi">
          <button
            type="button"
            class="absolute top-1/2 left-3 grid size-11 -translate-y-1/2 place-items-center rounded-full border bg-black/50 text-xl hover:bg-black/70"
            aria-label="Classe précédente"
            @click="decaler(-1)"
          >
            ‹
          </button>
          <button
            type="button"
            class="absolute top-1/2 right-3 grid size-11 -translate-y-1/2 place-items-center rounded-full border bg-black/50 text-xl hover:bg-black/70"
            aria-label="Classe suivante"
            @click="decaler(1)"
          >
            ›
          </button>
        </template>
      </ScenePersonnage>
    </section>

    <p v-if="chargement" class="text-muted-foreground">Les héros se rassemblent…</p>
    <p v-if="erreur" role="alert" class="text-destructive">{{ erreur }}</p>

    <template v-if="!chargement">
      <section aria-label="Personnages" class="grid gap-4 md:grid-cols-3">
        <Card
          v-for="p in personnages"
          :key="p.id"
          class="flex cursor-pointer flex-col transition-colors"
          :class="selection === p.id ? 'border-2' : 'hover:bg-accent/30'"
          :style="{ borderColor: selection === p.id ? CLASSES[p.classe].couleur : undefined }"
          @click="selection = p.id"
        >
          <CardHeader>
            <CardTitle class="text-2xl">{{ p.pseudo }}</CardTitle>
            <CardDescription>
              <span :style="{ color: CLASSES[p.classe].couleur }">{{ CLASSES[p.classe].nom }}</span>
              · niveau {{ p.niveau }}
              <span v-if="!p.intro_vue"> · jamais descendu</span>
            </CardDescription>
          </CardHeader>
          <CardContent class="mt-auto flex flex-wrap gap-2">
            <template v-if="aSupprimer === p.id">
              <p class="w-full text-sm text-destructive">
                Supprimer {{ p.pseudo }} ? Son niveau et son sac seront perdus.
              </p>
              <Button variant="destructive" :disabled="occupe" @click.stop="supprimer(p)"
                >Oui, supprimer</Button
              >
              <Button variant="outline" :disabled="occupe" @click.stop="aSupprimer = null"
                >Annuler</Button
              >
            </template>
            <template v-else>
              <Button :disabled="occupe" @click.stop="jouer(p)">Jouer</Button>
              <Button
                variant="outline"
                :disabled="occupe"
                @click.stop="router.push({ name: 'creation-personnage', query: { id: p.id } })"
                >Apparence</Button
              >
              <Button variant="outline" :disabled="occupe" @click.stop="aSupprimer = p.id"
                >Supprimer</Button
              >
            </template>
          </CardContent>
        </Card>

        <Card
          v-for="n in placesLibres"
          :key="`libre-${n}`"
          class="flex min-h-40 cursor-pointer items-center justify-center border-dashed hover:bg-accent/30"
          @click="router.push({ name: 'creation-personnage' })"
        >
          <CardContent class="text-center text-sm text-muted-foreground">Place libre</CardContent>
        </Card>
        <Card
          v-for="n in verrouillees"
          :key="`verrou-${n}`"
          class="flex min-h-40 items-center justify-center border-dashed opacity-60"
        >
          <CardContent class="text-center text-sm text-muted-foreground">
            Place verrouillée ·
            {{
              n === 1
                ? `${etages.reussis % etages.parPlace} / ${etages.parPlace} étages réussis`
                : `${etages.parPlace} étages de plus`
            }}
          </CardContent>
        </Card>
      </section>

      <div v-if="placesLibres > 0">
        <Button size="lg" @click="router.push({ name: 'creation-personnage' })"
          >Créer un personnage</Button
        >
      </div>
      <p v-else class="text-sm text-muted-foreground">
        Tes {{ max }} places sont prises : supprime un personnage pour en créer un nouveau.
      </p>
    </template>

    <RouterLink :to="{ name: 'dashboard' }" class="text-sm text-muted-foreground underline"
      >Retour au tableau de bord</RouterLink
    >
  </main>
</template>
