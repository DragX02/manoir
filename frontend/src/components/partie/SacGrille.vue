<script setup lang="ts">
import '@/donjon/sac.css'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

import IconeObjet from '@/components/partie/IconeObjet.vue'
import { Button } from '@/components/ui/button'
import { MATIERES, RARETES } from '@/donjon/regles'
import {
  COLONNES,
  IDENTIFICATION,
  PARCHEMIN_INCONNU,
  TAILLE_SAC,
  cleMatiere,
  deplacer,
  entrees,
  grille,
  identifie,
  peutEquiper,
  type Entree,
} from '@/donjon/sac'
import { EMPLACEMENTS, NOMS_EMPLACEMENTS, emplacementDe, type Emplacement } from '@/donjon/tenue'
import type { Objet } from '@/donjon/types'
import { ErreurApi } from '@/lib/api'
import { deplacerObjet, identifierObjet, jeterObjet } from '@/lib/donjon'
import { useDonjonStore } from '@/stores/donjon'

type Place = Emplacement | 'arme'
const PLACES: Place[] = ['arme', ...EMPLACEMENTS]

const emit = defineEmits<{ equipement: [] }>()
const donjon = useDonjonStore()

const actif = ref(0)
const selection = ref<string | null>(null)
const tenu = ref<string | null>(null)
const aJeter = ref<string | null>(null)
const annonce = ref('')
const occupe = ref(false)
const glisse = ref<{ cle: string; x: number; y: number; depuis: Place | null } | null>(null)
const cellules = ref<HTMLButtonElement[]>([])
let depart: { cle: string; x: number; y: number; depuis: Place | null } | null = null

const vue = computed(() => grille(donjon.inventaire))
const parCle = computed(() => new Map(entrees(donjon.inventaire).map((e) => [e.cle, e])))
const parchemins = computed(() => donjon.inventaire.matieres[IDENTIFICATION] ?? 0)
const choisie = computed(() =>
  selection.value ? (parCle.value.get(selection.value) ?? null) : null,
)

const porte = (place: Place) => {
  const id = donjon.profil?.equipement[place]
  return donjon.inventaire.objets.find((o) => o.id === id) ?? null
}
const estPorte = (cle: string) => Object.values(donjon.profil?.equipement ?? {}).includes(cle)
const entreePortee = (place: Place): Entree | null => {
  const o = porte(place)
  return o ? { cle: o.id, genre: 'objet', objet: o } : null
}

const RARETE_INCONNUE = (o: Objet) => RARETES[o.rarete]?.nom ?? o.rarete
const nom = (e: Entree) =>
  e.genre === 'matiere'
    ? `${MATIERES[e.matiere] ?? e.matiere}${e.quantite > 1 ? ` ×${e.quantite}` : ''}`
    : identifie(e.objet)
      ? `${e.objet.nom}${e.objet.enchant ? ` +${e.objet.enchant}` : ''}`
      : `${e.objet.nom} (${RARETE_INCONNUE(e.objet).toLowerCase()})`

const stat = (o: Objet) =>
  o.type === 'arme'
    ? { valeur: o.stats.degats ?? 0, unite: 'dégâts' }
    : o.type === 'armure'
      ? { valeur: o.stats.armure ?? 0, unite: 'armure' }
      : null

const detailPotion = (o: Objet) =>
  o.sorte === 'vie'
    ? `+${o.stats.soin ?? 0} PV`
    : o.sorte === 'mana'
      ? `+${o.stats.mana ?? 0} mana`
      : `+${o.stats.bonus_attaque_pct ?? 0} % attaque`

function ecartAvec(o: Objet) {
  if (!peutEquiper(o) || estPorte(o.id)) return null
  const mien = stat(o)
  if (!mien) return null
  const actuel = porte(emplacementDe(o))
  return mien.valeur - (actuel ? (stat(actuel)?.valeur ?? 0) : 0)
}

const comparaison = computed(() => {
  const e = choisie.value
  if (!e || e.genre !== 'objet' || !peutEquiper(e.objet) || estPorte(e.cle)) return null
  const actuel = porte(emplacementDe(e.objet))
  const mien = stat(e.objet)
  if (!mien) return null
  const ecart = mien.valeur - (actuel ? (stat(actuel)?.valeur ?? 0) : 0)
  return { ecart, unite: mien.unite, contre: actuel?.nom ?? 'rien' }
})

const libelleCase = (c: number) => {
  const e = vue.value.parCase[c]
  if (!e) return `Case ${c + 1}, vide`
  return `Case ${c + 1}, ${nom(e)}${estPorte(e.cle) ? ', porté' : ''}`
}

function dire(texte: string) {
  annonce.value = ''
  nextTick(() => (annonce.value = texte))
}

function message(e: unknown, defaut: string) {
  return e instanceof ErreurApi ? e.message : defaut
}

function equiper(o: Objet) {
  if (!donjon.profil) return
  if (!identifie(o)) return dire('Identifie cet objet avant de l’équiper.')
  if (o.type === 'potion') return dire('Une potion se boit en jeu avec R, T ou G.')
  donjon.profil.equipement = { ...donjon.profil.equipement, [emplacementDe(o)]: o.id }
  dire(`${o.nom} équipé.`)
  emit('equipement')
}

function retirer(place: Place) {
  if (!donjon.profil) return
  const o = porte(place)
  const equipement = { ...donjon.profil.equipement }
  delete equipement[place]
  donjon.profil.equipement = equipement
  if (o) dire(`${o.nom} retiré.`)
  emit('equipement')
}

function basculer(e: Entree) {
  if (e.genre !== 'objet') return
  if (estPorte(e.cle)) retirer(emplacementDe(e.objet))
  else equiper(e.objet)
}

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const icone = (cle: string) =>
  [...document.querySelectorAll<HTMLElement>('.sac-case[data-cle] > svg')].find(
    (el) => el.parentElement?.dataset.cle === cle,
  ) ?? null

async function animer(changement: () => void, cles: string[]) {
  const avant = new Map(cles.map((cle) => [cle, icone(cle)?.getBoundingClientRect()]))
  changement()
  await nextTick()
  if (calme()) return
  for (const [cle, rect] of avant) {
    const el = icone(cle)
    if (!el || !rect || !el.animate) continue
    const apres = el.getBoundingClientRect()
    const dx = rect.left - apres.left
    const dy = rect.top - apres.top
    if (!dx && !dy) continue
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
      duration: 180,
      easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    })
  }
}

function eclat(cle: string) {
  nextTick(() => {
    const el = icone(cle)
    if (!el?.animate || calme()) return
    el.animate(
      [
        { transform: 'scale(0.6)', filter: 'brightness(2.2)' },
        { transform: 'scale(1.12)', filter: 'brightness(1.4)' },
        { transform: 'none', filter: 'none' },
      ],
      { duration: 420, easing: 'ease-out' },
    )
  })
}

async function poser(cle: string, c: number) {
  const avant = donjon.inventaire
  const occupant = vue.value.parCase[c]?.cle
  const cles = occupant ? [cle, occupant] : [cle]
  await animer(() => (donjon.inventaire = deplacer(avant, cle, c)), cles)
  try {
    donjon.inventaire = (await deplacerObjet(cle, c)).inventaire
  } catch (e) {
    await animer(() => (donjon.inventaire = avant), cles)
    dire(message(e, 'Déplacement impossible.'))
  }
}

async function identifier(cle: string) {
  const cible = parCle.value.get(cle)
  if (!cible) return
  const inconnu =
    (cible.genre === 'objet' && !identifie(cible.objet)) ||
    (cible.genre === 'matiere' && cible.matiere === PARCHEMIN_INCONNU)
  if (!inconnu) return dire('Cet objet est déjà identifié.')
  if (parchemins.value < 1) return dire('Il te faut un parchemin d’identification.')
  occupe.value = true
  try {
    const r = await identifierObjet(cle)
    donjon.inventaire = r.inventaire
    eclat(r.objet ? cle : cleMatiere(r.matiere ?? ''))
    if (r.objet) {
      const s = stat(r.objet)
      const detail = s ? `${s.valeur} ${s.unite}` : detailPotion(r.objet)
      dire(`C’était ${r.objet.nom}, ${RARETE_INCONNUE(r.objet).toLowerCase()} : ${detail}.`)
    } else if (r.matiere) {
      selection.value = cleMatiere(r.matiere)
      dire(`Le parchemin était : ${MATIERES[r.matiere] ?? r.matiere}.`)
    }
  } catch (e) {
    dire(message(e, 'Identification impossible.'))
  } finally {
    occupe.value = false
  }
}

function demanderJet(cle: string) {
  if (estPorte(cle)) return dire('Retire cet objet avant de le jeter.')
  selection.value = cle
  aJeter.value = cle
}

async function jeter() {
  const cle = aJeter.value
  aJeter.value = null
  if (!cle) return
  const e = parCle.value.get(cle)
  occupe.value = true
  try {
    donjon.inventaire = (await jeterObjet(cle)).inventaire
    if (selection.value === cle) selection.value = null
    if (e) dire(`${nom(e)} jeté.`)
  } catch (err) {
    dire(message(err, 'Impossible de jeter cet objet.'))
  } finally {
    occupe.value = false
  }
}

function deposer(cle: string, cible: string) {
  const source = parCle.value.get(cle)
  if (!source) return
  if (cible === 'corbeille') return demanderJet(cle)
  if (cible.startsWith('place:')) {
    const place = cible.slice(6) as Place
    if (
      source.genre !== 'objet' ||
      source.objet.type === 'potion' ||
      emplacementDe(source.objet) !== place
    )
      return dire(`Cet objet ne va pas à l’emplacement ${NOMS_EMPLACEMENTS[place].toLowerCase()}.`)
    return equiper(source.objet)
  }
  const c = Number(cible.slice(5))
  const occupant = vue.value.parCase[c]
  if (cle === cleMatiere(IDENTIFICATION) && occupant && occupant.cle !== cle) {
    const inconnu =
      (occupant.genre === 'objet' && !identifie(occupant.objet)) ||
      (occupant.genre === 'matiere' && occupant.matiere === PARCHEMIN_INCONNU)
    if (inconnu) return identifier(occupant.cle)
  }
  if (vue.value.parCase[c]?.cle === cle) return
  poser(cle, c)
  dire(`${nom(source)} posé en case ${c + 1}.`)
}

const source = computed(() => {
  const cle = glisse.value?.cle ?? tenu.value
  return cle ? (parCle.value.get(cle) ?? null) : null
})

const inconnu = (e: Entree | null | undefined) =>
  !!e &&
  ((e.genre === 'objet' && !identifie(e.objet)) ||
    (e.genre === 'matiere' && e.matiere === PARCHEMIN_INCONNU))

function etatCible(cible: string): 'possible' | 'interdit' | 'identifier' | null {
  const s = source.value
  if (!s) return null
  if (cible === 'corbeille') return estPorte(s.cle) ? 'interdit' : 'possible'
  if (cible.startsWith('place:')) {
    const ok =
      s.genre === 'objet' &&
      s.objet.type !== 'potion' &&
      identifie(s.objet) &&
      emplacementDe(s.objet) === cible.slice(6)
    return ok ? 'possible' : 'interdit'
  }
  const occupant = vue.value.parCase[Number(cible.slice(5))]
  if (s.cle === cleMatiere(IDENTIFICATION) && occupant && inconnu(occupant)) return 'identifier'
  return null
}

const classeCible = (cible: string) => {
  const etat = etatCible(cible)
  return etat ? `sac-${etat}` : ''
}

const bulle = ref<{ cle: string; x: number; y: number } | null>(null)
let minuterieBulle: ReturnType<typeof setTimeout> | undefined

function survoler(ev: PointerEvent, cle: string | undefined) {
  clearTimeout(minuterieBulle)
  bulle.value = null
  if (!cle || ev.pointerType === 'touch' || glisse.value) return
  const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect()
  minuterieBulle = setTimeout(() => {
    const x = rect.right + 256 > window.innerWidth ? rect.left - 256 : rect.right + 8
    if (!glisse.value) bulle.value = { cle, x, y: rect.top }
  }, 250)
}

function quitter() {
  clearTimeout(minuterieBulle)
  bulle.value = null
}

const entreeBulle = computed(() =>
  bulle.value ? (parCle.value.get(bulle.value.cle) ?? null) : null,
)

function cibleSous(x: number, y: number) {
  const el = document.elementFromPoint(x, y)
  return el instanceof Element
    ? (el.closest<HTMLElement>('[data-cible]')?.dataset.cible ?? null)
    : null
}

function surPointeurBas(ev: PointerEvent, cle: string | undefined, depuis: Place | null = null) {
  quitter()
  if (!cle || ev.button !== 0) return
  depart = { cle, x: ev.clientX, y: ev.clientY, depuis }
  window.addEventListener('pointermove', surPointeurBouge)
  window.addEventListener('pointerup', surPointeurHaut, { once: true })
}

function surPointeurBouge(ev: PointerEvent) {
  if (!depart) return
  if (!glisse.value && Math.hypot(ev.clientX - depart.x, ev.clientY - depart.y) < 6) return
  glisse.value = { cle: depart.cle, x: ev.clientX, y: ev.clientY, depuis: depart.depuis }
}

function surPointeurHaut(ev: PointerEvent) {
  window.removeEventListener('pointermove', surPointeurBouge)
  const g = glisse.value
  glisse.value = null
  depart = null
  if (!g) return
  const cible = cibleSous(ev.clientX, ev.clientY)
  if (!cible) return
  if (g.depuis && cible.startsWith('case:')) return retirer(g.depuis)
  deposer(g.cle, cible)
}

onBeforeUnmount(() => {
  clearTimeout(minuterieBulle)
  window.removeEventListener('pointermove', surPointeurBouge)
  window.removeEventListener('pointerup', surPointeurHaut)
})

function viser(c: number) {
  actif.value = Math.max(0, Math.min(TAILLE_SAC - 1, c))
  const e = vue.value.parCase[actif.value]
  if (e) selection.value = e.cle
  nextTick(() => cellules.value[actif.value]?.focus())
}

function surClicCase(c: number) {
  actif.value = c
  const e = vue.value.parCase[c]
  if (tenu.value) {
    deposer(tenu.value, `case:${c}`)
    tenu.value = null
    return
  }
  selection.value = e?.cle ?? null
  aJeter.value = null
}

function surToucheCase(ev: KeyboardEvent, c: number) {
  const e = vue.value.parCase[c]
  const touches: Record<string, () => void> = {
    ArrowRight: () => viser(c + 1),
    ArrowLeft: () => viser(c - 1),
    ArrowDown: () => viser(c + COLONNES),
    ArrowUp: () => viser(c - COLONNES),
    Home: () => viser(0),
    End: () => viser(TAILLE_SAC - 1),
    Enter: () => prendreOuPoser(c),
    ' ': () => prendreOuPoser(c),
    e: () => e && basculer(e),
    i: () => e && identifier(e.cle),
    Delete: () => e && demanderJet(e.cle),
    Escape: () => {
      tenu.value = null
      dire('Déplacement annulé.')
    },
  }
  const action = touches[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key]
  if (!action || (ev.key === 'Escape' && !tenu.value)) return
  ev.preventDefault()
  ev.stopPropagation()
  action()
}

function prendreOuPoser(c: number) {
  const e = vue.value.parCase[c]
  if (tenu.value) {
    const cle = tenu.value
    tenu.value = null
    deposer(cle, `case:${c}`)
    return
  }
  if (!e) return
  tenu.value = e.cle
  selection.value = e.cle
  dire(`${nom(e)} pris. Flèches puis Entrée pour le poser, Échap pour annuler.`)
}

function prendreEnTrop(e: Entree) {
  tenu.value = e.cle
  selection.value = e.cle
  dire(`${nom(e)} pris. Va sur une case du sac et appuie sur Entrée pour le poser.`)
  viser(actif.value)
}

defineExpose({ viser })
</script>

<template>
  <div class="sac" :class="{ 'sac-glisse': glisse }">
    <ul class="sac-porte" aria-label="Équipement porté">
      <li v-for="place in PLACES" :key="place">
        <button
          type="button"
          class="sac-place"
          :class="classeCible(`place:${place}`)"
          :data-cible="`place:${place}`"
          :aria-label="`${NOMS_EMPLACEMENTS[place]} : ${porte(place)?.nom ?? 'vide'}`"
          @pointerdown="surPointeurBas($event, porte(place)?.id, place)"
          @pointerenter="survoler($event, porte(place)?.id)"
          @pointerleave="quitter"
          @click="porte(place) ? (selection = porte(place)!.id) : null"
          @dblclick="porte(place) && retirer(place)"
        >
          <IconeObjet v-if="entreePortee(place)" :entree="entreePortee(place)!" />
          <span v-else class="sac-place-vide">{{ NOMS_EMPLACEMENTS[place] }}</span>
        </button>
      </li>
    </ul>

    <div class="flex min-w-0 flex-col gap-2">
      <div
        class="sac-grille"
        role="group"
        :aria-label="`Sac, ${TAILLE_SAC} cases. Flèches pour se déplacer, Entrée pour prendre et poser, E équiper, I identifier, Suppr jeter.`"
      >
        <button
          v-for="(e, c) in vue.parCase"
          :key="c"
          :ref="(el) => (cellules[c] = el as HTMLButtonElement)"
          type="button"
          class="sac-case"
          :class="[
            {
              'sac-choisie': e && e.cle === selection,
              'sac-tenue': e && e.cle === tenu,
              'sac-vise': tenu && c === actif,
            },
            classeCible(`case:${c}`),
          ]"
          :data-cible="`case:${c}`"
          :data-cle="e?.cle"
          :tabindex="c === actif ? 0 : -1"
          :aria-label="libelleCase(c)"
          @pointerdown="surPointeurBas($event, e?.cle)"
          @pointerenter="survoler($event, e?.cle)"
          @pointerleave="quitter"
          @click="surClicCase(c)"
          @dblclick="e && basculer(e)"
          @keydown="surToucheCase($event, c)"
          @focus="actif = c"
        >
          <IconeObjet v-if="e" :entree="e" />
          <span v-if="e && estPorte(e.cle)" class="sac-badge-porte" aria-hidden="true">P</span>
        </button>
      </div>

      <div v-if="vue.enTrop.length" class="flex flex-col gap-1.5">
        <p class="text-sm text-amber-400" role="status">
          Sac plein : {{ vue.enTrop.length }} objet(s) attendent une place. Jette quelque chose ou
          glisse-les sur une case.
        </p>
        <div class="sac-en-trop" role="group" aria-label="Objets en attente d’une place">
          <button
            v-for="e in vue.enTrop"
            :key="e.cle"
            type="button"
            class="sac-case"
            :class="{ 'sac-choisie': e.cle === selection, 'sac-tenue': e.cle === tenu }"
            :data-cle="e.cle"
            :aria-label="`En attente, ${nom(e)}`"
            @pointerdown="surPointeurBas($event, e.cle)"
            @pointerenter="survoler($event, e.cle)"
            @pointerleave="quitter"
            @click="selection = e.cle"
            @keydown.enter.prevent="prendreEnTrop(e)"
          >
            <IconeObjet :entree="e" />
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Parchemins d’identification : {{ parchemins }}</span>
        <span aria-hidden="true">· glisse un parchemin sur un objet inconnu pour l’identifier</span>
        <div
          class="sac-corbeille ml-auto"
          :class="classeCible('corbeille')"
          data-cible="corbeille"
          aria-hidden="true"
        >
          Jeter
        </div>
      </div>
    </div>

    <aside class="sac-detail" aria-label="Objet choisi">
      <template v-if="choisie">
        <div class="flex items-center gap-3">
          <div class="size-14 shrink-0"><IconeObjet :entree="choisie" /></div>
          <div class="min-w-0">
            <strong
              class="block truncate"
              :style="{
                color:
                  choisie.genre === 'objet' ? RARETES[choisie.objet.rarete]?.couleur : undefined,
              }"
              >{{ nom(choisie) }}</strong
            >
            <span v-if="choisie.genre === 'objet'" class="text-xs text-muted-foreground">
              {{
                choisie.objet.type === 'potion'
                  ? 'Potion'
                  : NOMS_EMPLACEMENTS[emplacementDe(choisie.objet)]
              }}
              · {{ RARETE_INCONNUE(choisie.objet) }}
              <template v-if="identifie(choisie.objet)">
                · niv. {{ choisie.objet.niveau }}</template
              >
            </span>
          </div>
        </div>
        <template v-if="choisie.genre === 'objet'">
          <p v-if="!identifie(choisie.objet)" class="text-sm text-muted-foreground">
            Nom et effets inconnus. Il faut un parchemin d’identification.
          </p>
          <p v-else class="text-sm">
            <template v-if="stat(choisie.objet)"
              >{{ stat(choisie.objet)!.valeur }} {{ stat(choisie.objet)!.unite }}</template
            >
            <template v-else>{{ detailPotion(choisie.objet) }}</template>
            <span
              v-if="comparaison"
              class="ml-2 font-semibold"
              :class="comparaison.ecart >= 0 ? 'text-emerald-400' : 'text-red-400'"
              >{{ comparaison.ecart >= 0 ? '+' : '' }}{{ comparaison.ecart }}
              {{ comparaison.unite }} face à {{ comparaison.contre }}</span
            >
          </p>
        </template>
        <div v-if="aJeter === choisie.cle" class="flex flex-wrap items-center gap-2 text-sm">
          Jeter {{ nom(choisie) }} pour de bon ?
          <Button size="sm" variant="destructive" :disabled="occupe" @click="jeter">Jeter</Button>
          <Button size="sm" variant="outline" @click="aJeter = null">Garder</Button>
        </div>
        <div v-else class="flex flex-wrap gap-2">
          <Button
            v-if="choisie.genre === 'objet' && choisie.objet.type !== 'potion'"
            size="sm"
            variant="outline"
            :disabled="!identifie(choisie.objet)"
            @click="basculer(choisie)"
            >{{ estPorte(choisie.cle) ? 'Retirer' : 'Équiper' }}</Button
          >
          <Button
            v-if="
              (choisie.genre === 'objet' && !identifie(choisie.objet)) ||
              (choisie.genre === 'matiere' && choisie.matiere === PARCHEMIN_INCONNU)
            "
            size="sm"
            :disabled="occupe || parchemins < 1"
            @click="identifier(choisie.cle)"
            >Identifier ({{ parchemins }})</Button
          >
          <Button
            size="sm"
            variant="ghost"
            :disabled="occupe || estPorte(choisie.cle)"
            @click="demanderJet(choisie.cle)"
            >Jeter</Button
          >
        </div>
      </template>
      <p v-else class="text-sm text-muted-foreground">
        Choisis un objet pour voir ce qu’il fait. Glisse-le pour le ranger ou l’équiper.
      </p>
    </aside>

    <p class="sr-only" aria-live="assertive">{{ annonce }}</p>

    <div
      v-if="bulle && entreeBulle"
      class="sac-bulle"
      role="tooltip"
      :style="{ left: `${bulle.x}px`, top: `${bulle.y}px` }"
    >
      <strong
        class="block"
        :style="{
          color:
            entreeBulle.genre === 'objet' ? RARETES[entreeBulle.objet.rarete]?.couleur : undefined,
        }"
        >{{ nom(entreeBulle) }}</strong
      >
      <template v-if="entreeBulle.genre === 'objet'">
        <span class="block text-muted-foreground">
          {{
            entreeBulle.objet.type === 'potion'
              ? 'Potion'
              : NOMS_EMPLACEMENTS[emplacementDe(entreeBulle.objet)]
          }}
          · {{ RARETE_INCONNUE(entreeBulle.objet) }}
          <template v-if="identifie(entreeBulle.objet)">
            · niv. {{ entreeBulle.objet.niveau }}</template
          >
        </span>
        <span v-if="!identifie(entreeBulle.objet)" class="block">Non identifié</span>
        <span v-else-if="stat(entreeBulle.objet)" class="block"
          >{{ stat(entreeBulle.objet)!.valeur }} {{ stat(entreeBulle.objet)!.unite }}
          <span
            v-if="ecartAvec(entreeBulle.objet) !== null"
            :class="ecartAvec(entreeBulle.objet)! >= 0 ? 'text-emerald-400' : 'text-red-400'"
            >({{ ecartAvec(entreeBulle.objet)! >= 0 ? '+' : ''
            }}{{ ecartAvec(entreeBulle.objet) }})</span
          ></span
        >
        <span v-else class="block">{{ detailPotion(entreeBulle.objet) }}</span>
        <span v-if="estPorte(entreeBulle.cle)" class="block text-emerald-400">Porté</span>
      </template>
    </div>

    <div
      v-if="glisse && parCle.get(glisse.cle)"
      class="sac-fantome"
      :style="{ left: `${glisse.x}px`, top: `${glisse.y}px` }"
      aria-hidden="true"
    >
      <IconeObjet :entree="parCle.get(glisse.cle)!" />
    </div>
  </div>
</template>
