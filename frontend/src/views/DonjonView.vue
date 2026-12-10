<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import EnteteJoueur from '@/components/compte/EnteteJoueur.vue'
import AttenteIA from '@/components/partie/AttenteIA.vue'
import ChroniqueCampagne from '@/components/partie/ChroniqueCampagne.vue'
import SacGrille from '@/components/partie/SacGrille.vue'
import ScenePersonnage from '@/components/personnages/ScenePersonnage.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  CLASSES,
  FORMULES,
  MATIERES,
  ORDRE_CLASSES,
  RARETES,
  STATS,
  auraPour,
  chanceEnchant,
  type Classe,
  type Stat,
} from '@/donjon/regles'
import { PHRASES_CREATION, PHRASES_PROFIL, messageErreurDonjon } from '@/donjon/attente'
import { EMPLACEMENTS, NOMS_EMPLACEMENTS, emplacementDe } from '@/donjon/tenue'
import type { NouvellePartie, Objet } from '@/donjon/types'
import { ErreurApi } from '@/lib/api'
import { creerPartie, enchanter, fabriquerParchemin, marquerIntroVue } from '@/lib/donjon'
import { useDonjonStore } from '@/stores/donjon'

const donjon = useDonjonStore()
const router = useRouter()

const theme = ref('Crypte des cendres')
const message = ref('')
const tonMessage = ref<'bon' | 'mauvais' | ''>('')
const occupe = ref(false)
const entree = ref(false)

const classe = computed(() => (donjon.profil ? CLASSES[donjon.profil.classe] : null))
const EMPLACEMENTS_EQUIPEMENT = ['arme', ...EMPLACEMENTS] as const
type EmplacementEquipement = (typeof EMPLACEMENTS_EQUIPEMENT)[number]
const objetsDe = (emplacement: EmplacementEquipement) =>
  donjon.inventaire.objets.filter(
    (o) => o.type !== 'potion' && o.identifie !== false && emplacementDe(o) === emplacement,
  )
const equipe = (o: Objet) =>
  o.type !== 'potion' && donjon.profil?.equipement[emplacementDe(o)] === o.id

function dire(texte: string, ton: 'bon' | 'mauvais' | '' = '') {
  message.value = texte
  tonMessage.value = ton
}

async function sauver() {
  try {
    await donjon.sauver()
  } catch (e) {
    dire(e instanceof Error ? e.message : 'Sauvegarde impossible.', 'mauvais')
  }
}

function choisirClasse(c: Classe) {
  donjon.changerClasse(c)
  dire(`${CLASSES[c].nom} choisi : tes points de stats et de compétences sont rendus.`)
  sauver()
}

function ajouterStat(stat: Stat) {
  if (!donjon.profil || donjon.pointsStats <= 0) return
  donjon.profil.stats[stat] = (donjon.profil.stats[stat] ?? 0) + 1
  sauver()
}

function redistribuer() {
  if (!donjon.profil) return
  donjon.profil.stats = {}
  sauver()
}

function monterSort(id: string) {
  if (!donjon.profil || donjon.pointsCompetences <= 0) return
  const actuel = donjon.profil.competences[id] ?? 1
  if (actuel >= 10) return
  donjon.profil.competences[id] = actuel + 1
  sauver()
}

function equiper(o: Objet) {
  if (!donjon.profil || o.type === 'potion') return
  donjon.profil.equipement = { ...donjon.profil.equipement, [emplacementDe(o)]: o.id }
  sauver()
}

function retirer(emplacement: EmplacementEquipement) {
  if (!donjon.profil) return
  const equipement = { ...donjon.profil.equipement }
  delete equipement[emplacement]
  donjon.profil.equipement = equipement
  sauver()
}

async function tenterEnchant(o: Objet) {
  occupe.value = true
  try {
    const resultat = await enchanter(o.id)
    donjon.inventaire = resultat.inventaire
    if (resultat.reussi) dire(`${o.nom} passe à +${resultat.enchant}.`, 'bon')
    else dire(`Échec : ${o.nom} retombe à +0.`, 'mauvais')
  } catch (e) {
    dire(e instanceof ErreurApi ? e.message : 'Enchantement impossible.', 'mauvais')
  } finally {
    occupe.value = false
  }
}

async function fabriquer(formule: string) {
  occupe.value = true
  try {
    donjon.inventaire = (await fabriquerParchemin(formule)).inventaire
    dire(`${MATIERES[formule]} fabriqué.`, 'bon')
  } catch (e) {
    dire(e instanceof ErreurApi ? e.message : 'Fabrication impossible.', 'mauvais')
  } finally {
    occupe.value = false
  }
}

function basculerAuto(sorte: 'vie' | 'mana') {
  if (!donjon.profil) return
  const actuel = donjon.profil.potions_auto[sorte] ?? {
    actif: false,
    seuil: sorte === 'vie' ? 35 : 25,
  }
  donjon.profil.potions_auto = {
    ...donjon.profil.potions_auto,
    [sorte]: { ...actuel, actif: !actuel.actif },
  }
  sauver()
}

function changerSeuil(sorte: 'vie' | 'mana', valeur: number) {
  if (!donjon.profil) return
  const actuel = donjon.profil.potions_auto[sorte] ?? { actif: true, seuil: 35 }
  donjon.profil.potions_auto = {
    ...donjon.profil.potions_auto,
    [sorte]: { ...actuel, seuil: valeur },
  }
  sauver()
}

const parchemin = (o: Objet) =>
  donjon.inventaire.matieres[o.type === 'arme' ? 'parchemin_arme' : 'parchemin_armure'] ?? 0
const peutFabriquer = (formule: string) =>
  Object.entries(FORMULES[formule] ?? {}).every(
    ([m, n]) => (donjon.inventaire.matieres[m] ?? 0) >= n,
  )
const libelleAura = (enchant: number) => auraPour(enchant)?.nom ?? 'aucune'

const IntroCinematique = defineAsyncComponent(
  () => import('@/components/intro/IntroCinematique.vue'),
)
const cinematique = ref(false)
let partiePrete: NouvellePartie | null = null

function allerEnPartie(partie: NouvellePartie) {
  donjon.partie = partie
  donjon.inventaire = partie.inventaire
  router.push({ name: 'donjon-partie', params: { id: partie.partie_id } })
}

function noterIntroVue() {
  const profil = donjon.profil
  if (!profil || profil.intro_vue) return
  profil.intro_vue = true
  marquerIntroVue(profil.id).catch(() => {})
}

function finCinematique() {
  noterIntroVue()
  cinematique.value = false
  const partie = partiePrete
  partiePrete = null
  if (partie) allerEnPartie(partie)
}

async function entrer() {
  occupe.value = true
  entree.value = true
  partiePrete = null
  dire('')
  cinematique.value = !donjon.profil?.intro_vue
  try {
    const partie = await creerPartie(theme.value)
    if (cinematique.value) partiePrete = partie
    else allerEnPartie(partie)
  } catch (e) {
    cinematique.value = false
    dire(
      messageErreurDonjon(
        e instanceof ErreurApi ? e.statut : undefined,
        e instanceof Error ? e.message : '',
        'Le donjon n’a pas pu être créé.',
      ),
      'mauvais',
    )
  } finally {
    occupe.value = false
    entree.value = false
  }
}

onMounted(async () => {
  await donjon.charger()
  if (donjon.sansPersonnage) router.replace({ name: 'personnages' })
})
</script>

<template>
  <main class="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10">
    <IntroCinematique v-if="cinematique" auto @fin="finCinematique" />
    <div
      v-if="entree && !cinematique"
      class="fixed inset-0 z-50 grid place-items-center bg-black/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Création du donjon"
    >
      <div class="w-full max-w-lg rounded-xl border bg-card p-6">
        <AttenteIA
          effet="brume"
          titre="Les agents préparent ton donjon…"
          :phrases="PHRASES_CREATION"
        />
        <p class="text-center text-sm text-muted-foreground">
          La génération peut prendre jusqu’à une minute et demie.
        </p>
      </div>
    </div>
    <EnteteJoueur />
    <div class="flex flex-col gap-2">
      <h1 class="text-4xl font-semibold">Le donjon</h1>
      <p v-if="donjon.profil" class="flex flex-wrap items-center gap-3">
        <span class="text-lg font-semibold">{{ donjon.profil.pseudo }}</span>
        <RouterLink
          :to="{ name: 'personnages' }"
          class="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >Changer de personnage</RouterLink
        >
      </p>
      <p class="narration text-muted-foreground">
        Tout se prépare ici, avant la descente : classe, stats, compétences, équipement, parchemins
        et potions.
      </p>
    </div>

    <AttenteIA
      v-if="donjon.chargement"
      effet="bougies"
      titre="Le donjon s’éveille…"
      :phrases="PHRASES_PROFIL"
    />
    <p v-else-if="donjon.erreur" role="alert" class="text-destructive">{{ donjon.erreur }}</p>

    <template v-else-if="donjon.profil && classe && donjon.stats">
      <Card aria-labelledby="titre-entrer" role="region">
        <CardHeader>
          <CardTitle id="titre-entrer" class="text-2xl">Entrer dans le donjon</CardTitle>
          <CardDescription>
            Les agents génèrent un labyrinthe neuf à chaque partie, sa quête, son boss et son
            énigme.
            <button
              type="button"
              class="ml-1 underline underline-offset-2 hover:text-foreground"
              :disabled="occupe"
              @click="cinematique = true"
            >
              Revoir la cinématique
            </button>
          </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-3 md:flex-row md:items-end">
          <label class="flex flex-1 flex-col gap-1 text-sm">
            Thème du donjon
            <input
              v-model="theme"
              maxlength="80"
              class="h-10 rounded-md border bg-background px-3 text-base"
            />
          </label>
          <Button :disabled="occupe || theme.trim().length < 2" @click="entrer">
            {{ entree ? 'Les agents préparent ton donjon…' : 'Entrer' }}
          </Button>
        </CardContent>
      </Card>

      <p
        v-if="message"
        role="status"
        :class="
          tonMessage === 'mauvais'
            ? 'text-destructive'
            : tonMessage === 'bon'
              ? 'text-emerald-500'
              : 'text-muted-foreground'
        "
      >
        {{ message }}
      </p>

      <Card aria-labelledby="titre-classe" role="region">
        <CardHeader>
          <CardTitle id="titre-classe">Classe</CardTitle>
          <CardDescription
            >Changer de classe rend tous les points ; le niveau est conservé.</CardDescription
          >
        </CardHeader>
        <CardContent class="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
          <button
            v-for="id in ORDRE_CLASSES"
            :key="id"
            type="button"
            class="flex min-h-24 flex-col gap-1 rounded-lg border p-3 text-left text-sm transition-colors"
            :class="donjon.profil.classe === id ? 'border-2 bg-accent' : 'hover:bg-accent/50'"
            :style="{ borderColor: donjon.profil.classe === id ? CLASSES[id].couleur : undefined }"
            :aria-pressed="donjon.profil.classe === id"
            @click="choisirClasse(id)"
          >
            <span class="text-base font-semibold" :style="{ color: CLASSES[id].couleur }">{{
              CLASSES[id].nom
            }}</span>
            <span class="text-muted-foreground">{{ CLASSES[id].role }}</span>
            <span class="text-muted-foreground">
              {{ CLASSES[id].attaques.principale.nom }} · {{ CLASSES[id].attaques.secondaire.nom }}
            </span>
          </button>
        </CardContent>
      </Card>

      <div class="grid gap-6 lg:grid-cols-2">
        <Card aria-labelledby="titre-stats" role="region">
          <CardHeader>
            <CardTitle id="titre-stats"
              >{{ classe.nom }} · niveau {{ donjon.profil.niveau }}</CardTitle
            >
            <CardDescription>
              {{ donjon.profil.dans_niveau }} / {{ donjon.profil.pour_niveau }} XP · PV
              {{ Math.round(donjon.stats.pvMax) }} · mana {{ Math.round(donjon.stats.manaMax) }} ·
              {{ donjon.pointsStats }} point(s) à placer
            </CardDescription>
          </CardHeader>
          <CardContent class="flex flex-col gap-2">
            <div
              v-for="s in STATS"
              :key="s.id"
              class="flex items-center justify-between gap-3 border-b pb-2 last:border-0"
            >
              <span>
                {{ s.nom }}<span v-if="classe.statPrincipale === s.id"> ★</span>
                <span class="text-sm text-muted-foreground"> · {{ s.effet }}</span>
              </span>
              <span class="ml-auto tabular-nums">{{
                classe.base[s.id] + (donjon.profil.stats[s.id] ?? 0)
              }}</span>
              <Button
                size="icon-sm"
                variant="outline"
                :disabled="donjon.pointsStats <= 0"
                :aria-label="`Ajouter un point en ${s.nom}`"
                @click="ajouterStat(s.id)"
                >+</Button
              >
            </div>
            <p class="text-sm text-muted-foreground">
              ★ stat principale : elle augmente les dégâts et la puissance des sorts.
            </p>
            <Button variant="outline" @click="redistribuer">Redistribuer les points</Button>
          </CardContent>
        </Card>

        <Card aria-labelledby="titre-sorts" role="region">
          <CardHeader>
            <CardTitle id="titre-sorts">Compétences</CardTitle>
            <CardDescription>
              Clic gauche : {{ classe.attaques.principale.nom }} · clic droit :
              {{ classe.attaques.secondaire.nom }} · {{ donjon.pointsCompetences }} point(s) à
              placer
            </CardDescription>
          </CardHeader>
          <CardContent class="flex flex-col gap-2">
            <div
              v-for="(sort, i) in classe.sorts"
              :key="sort.id"
              class="flex items-center gap-3 border-b pb-2 last:border-0"
            >
              <span class="flex-1">
                <strong>{{ i + 1 }}</strong> · {{ sort.nom }}
                <span class="text-sm text-muted-foreground">
                  ·
                  {{
                    donjon.profil.niveau >= sort.niveauRequis
                      ? `niv. ${donjon.profil.competences[sort.id] ?? 1}/10`
                      : `niveau ${sort.niveauRequis} requis`
                  }}
                  · {{ sort.mana }} mana · {{ sort.recharge }} s
                </span>
                <span class="block text-sm text-muted-foreground">{{ sort.description }}</span>
              </span>
              <Button
                size="icon-sm"
                variant="outline"
                :disabled="
                  donjon.pointsCompetences <= 0 ||
                  donjon.profil.niveau < sort.niveauRequis ||
                  (donjon.profil.competences[sort.id] ?? 1) >= 10
                "
                :aria-label="`Monter ${sort.nom}`"
                @click="monterSort(sort.id)"
              >
                +
              </Button>
            </div>
          </CardContent>
        </Card>

        <ChroniqueCampagne />

        <Card aria-labelledby="titre-sac" role="region" class="lg:col-span-2">
          <CardHeader>
            <CardTitle id="titre-sac">Sac</CardTitle>
            <CardDescription>
              Les objets ramassés sont inconnus : glisse un parchemin d’identification dessus pour
              les révéler. Glisse un objet pour le ranger, l’équiper ou le jeter.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SacGrille @equipement="sauver" />
          </CardContent>
        </Card>

        <Card aria-labelledby="titre-equipement" role="region">
          <CardHeader>
            <CardTitle id="titre-equipement">Équipement et enchantement</CardTitle>
            <CardDescription>
              Garanti jusqu’à +5, puis la chance baisse ; un échec renvoie l’objet à +0. Chaque
              essai consomme un parchemin.
            </CardDescription>
          </CardHeader>
          <CardContent class="flex flex-col gap-4">
            <div
              class="h-72 overflow-hidden rounded-lg border bg-black/40"
              aria-label="Aperçu de ton héros équipé"
            >
              <ScenePersonnage
                :classe="donjon.profil.classe"
                :graine="donjon.profil.id"
                :apparence="donjon.apparence"
                :tenue="donjon.tenue"
                :aura="donjon.arme ? auraPour(donjon.arme.enchant)?.couleur : null"
                libre
              />
            </div>
            <div
              v-for="emplacement in EMPLACEMENTS_EQUIPEMENT"
              :key="emplacement"
              class="flex flex-col gap-2"
            >
              <h3 class="flex items-center gap-2 font-semibold">
                {{ NOMS_EMPLACEMENTS[emplacement] }}
                <Button
                  v-if="donjon.profil.equipement[emplacement]"
                  size="sm"
                  variant="ghost"
                  class="ml-auto h-7"
                  @click="retirer(emplacement)"
                  >Retirer</Button
                >
              </h3>
              <p v-if="!objetsDe(emplacement).length" class="text-sm text-muted-foreground">
                Rien pour cet emplacement dans le sac : les monstres en lâchent.
              </p>
              <div
                v-for="o in objetsDe(emplacement)"
                :key="o.id"
                class="flex flex-wrap items-center gap-2 rounded-md border p-2 text-sm"
                :class="equipe(o) ? 'border-2' : ''"
                :style="{ borderColor: RARETES[o.rarete]?.couleur }"
              >
                <span class="flex-1">
                  <strong :style="{ color: RARETES[o.rarete]?.couleur }"
                    >{{ o.nom }} +{{ o.enchant }}</strong
                  >
                  <span class="text-muted-foreground">
                    · {{ RARETES[o.rarete]?.nom ?? o.rarete }} · niv. {{ o.niveau }} ·
                    {{
                      o.type === 'arme' ? `${o.stats.degats} dégâts` : `${o.stats.armure} armure`
                    }}
                    · aura {{ libelleAura(o.enchant) }}
                  </span>
                </span>
                <Button size="sm" variant="outline" :disabled="equipe(o)" @click="equiper(o)">
                  {{ equipe(o) ? 'Équipé' : 'Équiper' }}
                </Button>
                <Button
                  size="sm"
                  :disabled="occupe || o.enchant >= 20 || parchemin(o) < 1"
                  @click="tenterEnchant(o)"
                >
                  +{{ o.enchant + 1 }} · {{ Math.round(chanceEnchant(o.enchant + 1) * 100) }} %
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card aria-labelledby="titre-parchemins" role="region">
          <CardHeader>
            <CardTitle id="titre-parchemins">Parchemins et matières</CardTitle>
            <CardDescription
              >Les étoffes spéciales se trouvent en fouillant certains culs-de-sac.</CardDescription
            >
          </CardHeader>
          <CardContent class="flex flex-col gap-3">
            <div
              v-for="(ingredients, formule) in FORMULES"
              :key="formule"
              class="flex items-center gap-3 text-sm"
            >
              <span class="flex-1">
                <strong>{{ MATIERES[formule] }}</strong> (en sac :
                {{ donjon.inventaire.matieres[formule] ?? 0 }})
                <span class="block text-muted-foreground">
                  <template v-for="(n, m, i) in ingredients" :key="m"
                    >{{ i ? ' + ' : '' }}{{ n }} {{ MATIERES[m] }} ({{
                      donjon.inventaire.matieres[m] ?? 0
                    }})</template
                  >
                </span>
              </span>
              <Button
                size="sm"
                variant="outline"
                :disabled="occupe || !peutFabriquer(formule)"
                @click="fabriquer(formule)"
                >Fabriquer</Button
              >
            </div>
          </CardContent>
        </Card>

        <Card aria-labelledby="titre-potions" role="region" class="lg:col-span-2">
          <CardHeader>
            <CardTitle id="titre-potions">Ceinture de potions</CardTitle>
            <CardDescription>
              En jeu : R vie, T mana, G attaque. Les potions de vie et de mana peuvent se boire
              seules sous un seuil.
            </CardDescription>
          </CardHeader>
          <CardContent class="grid gap-4 md:grid-cols-3">
            <div
              v-for="sorte in ['vie', 'mana'] as const"
              :key="sorte"
              class="flex flex-col gap-2 rounded-md border p-3 text-sm"
            >
              <span class="font-semibold"
                >Potions de {{ sorte }} : {{ donjon.potions[sorte].length }}</span
              >
              <label class="flex items-center gap-2">
                Boire seule sous
                {{ donjon.profil.potions_auto[sorte]?.seuil ?? (sorte === 'vie' ? 35 : 25) }} %
                <input
                  type="range"
                  min="10"
                  max="80"
                  step="5"
                  class="flex-1"
                  :value="donjon.profil.potions_auto[sorte]?.seuil ?? (sorte === 'vie' ? 35 : 25)"
                  @change="changerSeuil(sorte, Number(($event.target as HTMLInputElement).value))"
                />
              </label>
              <Button
                size="sm"
                :variant="donjon.profil.potions_auto[sorte]?.actif ? 'default' : 'outline'"
                @click="basculerAuto(sorte)"
              >
                {{ donjon.profil.potions_auto[sorte]?.actif ? 'Automatique' : 'Manuelle' }}
              </Button>
            </div>
            <div class="flex flex-col gap-2 rounded-md border p-3 text-sm">
              <span class="font-semibold"
                >Potions d’attaque : {{ donjon.potions.attaque.length }}</span
              >
              <span class="text-muted-foreground"
                >Bonus de dégâts pendant leur durée, touche G.</span
              >
            </div>
          </CardContent>
        </Card>
      </div>

      <RouterLink :to="{ name: 'dashboard' }" class="text-sm text-muted-foreground underline"
        >Retour au tableau de bord</RouterLink
      >
    </template>
  </main>
</template>
