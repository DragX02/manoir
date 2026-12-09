<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'

import ScenePersonnage from '@/components/personnages/ScenePersonnage.vue'
import { Button } from '@/components/ui/button'
import { MATIERES, RARETES, auraPour } from '@/donjon/regles'
import { EMPLACEMENTS, NOMS_EMPLACEMENTS, emplacementDe, type Emplacement } from '@/donjon/tenue'
import type { Objet } from '@/donjon/types'
import { useDonjonStore } from '@/stores/donjon'

const emit = defineEmits<{ fermer: []; equipement: [] }>()
const donjon = useDonjonStore()
const fenetre = ref<HTMLElement | null>(null)

const focusables = () => [
  ...(fenetre.value?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []),
]

onMounted(async () => {
  await nextTick()
  const premier = fenetre.value?.querySelector<HTMLElement>('[data-premier]:not([disabled])')
  ;(premier ?? focusables()[0] ?? fenetre.value)?.focus()
})

function garderFocus(e: KeyboardEvent) {
  const liste = focusables()
  if (!liste.length) return
  const premier = liste[0]!
  const dernier = liste[liste.length - 1]!
  if (e.shiftKey && document.activeElement === premier) {
    e.preventDefault()
    dernier.focus()
  } else if (!e.shiftKey && document.activeElement === dernier) {
    e.preventDefault()
    premier.focus()
  }
}

type EmplacementEquipement = Emplacement | 'arme'
const EMPLACEMENTS_EQUIPEMENT: EmplacementEquipement[] = ['arme', ...EMPLACEMENTS]

const equipables = computed(() => donjon.inventaire.objets.filter((o) => o.type !== 'potion'))
const potions = computed(() => donjon.inventaire.objets.filter((o) => o.type === 'potion'))
const matieres = computed(() => Object.entries(donjon.inventaire.matieres).filter(([, n]) => n > 0))

const porte = (emplacement: EmplacementEquipement) => {
  const id = donjon.profil?.equipement[emplacement]
  return donjon.inventaire.objets.find((o) => o.id === id) ?? null
}
const equipe = (o: Objet) =>
  o.type !== 'potion' && donjon.profil?.equipement[emplacementDe(o)] === o.id

const detail = (o: Objet) =>
  o.type === 'arme'
    ? `${o.stats.degats ?? 0} dégâts`
    : o.type === 'armure'
      ? `${o.stats.armure ?? 0} armure`
      : o.sorte === 'vie'
        ? `+${o.stats.soin ?? 0} PV`
        : o.sorte === 'mana'
          ? `+${o.stats.mana ?? 0} mana`
          : `+${o.stats.bonus_attaque_pct ?? 0} % attaque`

function equiper(o: Objet) {
  if (!donjon.profil || o.type === 'potion') return
  donjon.profil.equipement = { ...donjon.profil.equipement, [emplacementDe(o)]: o.id }
  emit('equipement')
}

function retirer(emplacement: EmplacementEquipement) {
  if (!donjon.profil) return
  const equipement = { ...donjon.profil.equipement }
  delete equipement[emplacement]
  donjon.profil.equipement = equipement
  emit('equipement')
}
</script>

<template>
  <section
    ref="fenetre"
    class="donjon-inventaire"
    role="dialog"
    aria-modal="true"
    aria-labelledby="titre-inventaire"
    tabindex="-1"
    @keydown.esc.stop="emit('fermer')"
    @keydown.tab="garderFocus"
  >
    <header class="flex items-center gap-3">
      <h2 id="titre-inventaire" class="text-xl font-semibold">Inventaire</h2>
      <span class="text-sm text-muted-foreground">B pour fermer</span>
      <Button class="ml-auto" size="sm" variant="outline" @click="emit('fermer')">Fermer</Button>
    </header>

    <div class="grid min-h-0 flex-1 gap-4 md:grid-cols-[minmax(0,15rem)_1fr]">
      <div class="flex flex-col gap-3">
        <div class="h-64 overflow-hidden rounded-lg border bg-black/40 md:h-80">
          <ScenePersonnage
            v-if="donjon.profil"
            :classe="donjon.profil.classe"
            :graine="donjon.profil.id"
            :apparence="donjon.apparence"
            :tenue="donjon.tenue"
            :aura="donjon.arme ? auraPour(donjon.arme.enchant)?.couleur : null"
            libre
          />
        </div>
        <ul class="flex flex-col gap-1.5 text-sm" aria-label="Équipement porté">
          <li
            v-for="emplacement in EMPLACEMENTS_EQUIPEMENT"
            :key="emplacement"
            class="flex items-center gap-2 rounded-md border px-2 py-1.5"
          >
            <span class="w-14 text-muted-foreground">{{ NOMS_EMPLACEMENTS[emplacement] }}</span>
            <span
              class="flex-1 truncate"
              :style="{
                color: porte(emplacement)
                  ? RARETES[porte(emplacement)!.rarete]?.couleur
                  : undefined,
              }"
              >{{ porte(emplacement)?.nom ?? '—' }}</span
            >
            <button
              v-if="porte(emplacement)"
              type="button"
              class="text-xs text-muted-foreground underline"
              @click="retirer(emplacement)"
            >
              Retirer
            </button>
          </li>
        </ul>
      </div>

      <div class="flex min-h-0 flex-col gap-4 overflow-y-auto pr-1">
        <section aria-labelledby="titre-sac" class="flex flex-col gap-2">
          <h3 id="titre-sac" class="font-semibold">Sac</h3>
          <p v-if="!equipables.length" class="text-sm text-muted-foreground">
            Aucune arme ni armure : les monstres en lâchent.
          </p>
          <div
            v-for="o in equipables"
            :key="o.id"
            class="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm"
            :class="equipe(o) ? 'border-2' : ''"
            :style="{ borderColor: RARETES[o.rarete]?.couleur }"
          >
            <span class="flex-1">
              <strong :style="{ color: RARETES[o.rarete]?.couleur }"
                >{{ o.nom }} +{{ o.enchant }}</strong
              >
              <span class="block text-muted-foreground">
                {{ NOMS_EMPLACEMENTS[emplacementDe(o)] }} ·
                {{ RARETES[o.rarete]?.nom ?? o.rarete }} · niv. {{ o.niveau }} · {{ detail(o) }}
              </span>
            </span>
            <Button
              size="sm"
              variant="outline"
              :disabled="equipe(o)"
              data-premier
              @click="equiper(o)"
            >
              {{ equipe(o) ? 'Équipé' : 'Équiper' }}
            </Button>
          </div>
        </section>

        <section aria-labelledby="titre-potions" class="flex flex-col gap-2">
          <h3 id="titre-potions" class="font-semibold">Potions</h3>
          <p v-if="!potions.length" class="text-sm text-muted-foreground">Aucune potion.</p>
          <ul class="grid gap-1.5 text-sm sm:grid-cols-2">
            <li v-for="o in potions" :key="o.id" class="rounded-md border px-2 py-1.5">
              {{ o.nom }} <span class="text-muted-foreground">· {{ detail(o) }}</span>
            </li>
          </ul>
        </section>

        <section
          v-if="matieres.length"
          aria-labelledby="titre-matieres"
          class="flex flex-col gap-2"
        >
          <h3 id="titre-matieres" class="font-semibold">Matières</h3>
          <p class="text-sm">
            <template v-for="([m, n], i) in matieres" :key="m"
              >{{ i ? ' · ' : '' }}{{ MATIERES[m] ?? m }} {{ n }}</template
            >
          </p>
        </section>
      </div>
    </div>
  </section>
</template>
