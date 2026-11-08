<script setup lang="ts">
import {
  cadreRareteUrl,
  enchantementUrl,
  equipementUrl,
  gradeUrl,
  objetUrl,
} from '@/lib/images'

// Objets d'énigme montrés à titre d'exemple.
const objetsEnigme = [
  { slug: 'loupe', nom: 'Loupe' },
  { slug: 'grande-cle', nom: 'Grande clé en fer' },
  { slug: 'medaillon', nom: 'Médaillon' },
]

const sorts = [
  { nom: 'Frappe sacrée', mana: 12 },
  { nom: 'Trait de lumière', mana: 15 },
  { nom: 'Bénédiction', mana: 18 },
  { nom: "Aura d'argent", mana: 20 },
]

const enchantements = [
  { slug: 'argent-beni', nom: 'Argent béni' },
  { slug: 'feu-sacre', nom: 'Feu sacré' },
  { slug: 'saignement', nom: 'Saignement' },
  { slug: 'vol-de-vie', nom: 'Vol de vie' },
  { slug: 'foudre', nom: 'Foudre' },
  { slug: 'givre', nom: 'Givre' },
  { slug: 'garde-sacree', nom: 'Garde sacrée' },
  { slug: 'epines', nom: 'Épines' },
  { slug: 'regeneration', nom: 'Régénération' },
  { slug: 'clarte', nom: 'Clarté' },
]

// Une pièce d'équipement par rareté, du plus commun au plus rare.
const raretes = [
  { slug: 'blanc', nom: 'Commun', objet: 'dague' },
  { slug: 'vert', nom: 'Peu commun', objet: 'arc' },
  { slug: 'bleu', nom: 'Rare', objet: 'heaume' },
  { slug: 'violet', nom: 'Épique', objet: 'cuirasse' },
  { slug: 'orange', nom: 'Légendaire', objet: 'hache' },
  { slug: 'rouge', nom: 'Mythique', objet: 'epee' },
  { slug: 'divin', nom: 'Divin', objet: 'amulette' },
]

const grades = ['D', 'C', 'B', 'A', 'S', 'SS']
</script>

<template>
  <section
    id="fonctionnalites"
    aria-labelledby="titre-fonctionnalites"
    class="scroll-mt-16 border-t border-border"
  >
    <div class="mx-auto max-w-6xl px-4 py-20">
      <h2 id="titre-fonctionnalites" class="text-center text-3xl font-semibold sm:text-4xl">
        Fonctionnalités
      </h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Réfléchir, combattre, s'équiper : trois façons de survivre jusqu'à l'aube.
      </p>

      <div class="mt-12 grid gap-6 lg:grid-cols-3">
        <!-- Énigmes -->
        <article class="rounded-lg border border-border bg-card p-6">
          <h3 class="text-xl font-semibold">Des énigmes à résoudre</h3>
          <p class="mt-2 text-muted-foreground">
            Six énigmes jalonnent le manoir : fouillez les pièces, rassemblez les objets, déchiffrez
            les indices. La solution se trouve en jouant, avec ce que vous écrivez.
          </p>
          <ul class="mt-6 flex gap-4">
            <li v-for="objet in objetsEnigme" :key="objet.slug">
              <img :src="objetUrl(objet.slug)" :alt="objet.nom" class="size-14" loading="lazy" />
            </li>
          </ul>
        </article>

        <!-- Combat -->
        <article class="rounded-lg border border-border bg-card p-6">
          <h3 class="text-xl font-semibold">Un combat tactique</h3>
          <p class="mt-2 text-muted-foreground">
            Corps à corps ou à distance, avec quatre sorts sacrés qui coûtent du mana, et dix
            enchantements pour vos armes, armures et bijoux. Les dégâts sont calculés par le jeu.
          </p>
          <ul class="mt-4 space-y-1 text-sm">
            <li v-for="sort in sorts" :key="sort.nom" class="flex justify-between gap-4">
              <span>{{ sort.nom }}</span>
              <span class="text-mana">{{ sort.mana }} mana</span>
            </li>
          </ul>
          <ul class="mt-6 flex flex-wrap gap-2">
            <li v-for="enchantement in enchantements" :key="enchantement.slug">
              <img
                :src="enchantementUrl(enchantement.slug)"
                :alt="enchantement.nom"
                :title="enchantement.nom"
                class="size-10"
                loading="lazy"
              />
            </li>
          </ul>
        </article>

        <!-- Inventaire -->
        <article class="rounded-lg border border-border bg-card p-6">
          <h3 class="text-xl font-semibold">Un inventaire à raretés</h3>
          <p class="mt-2 text-muted-foreground">
            Sept raretés, du commun au divin, et six grades de D à SS : plus un objet est rare, plus
            il est puissant et plus il accueille d'enchantements.
          </p>
          <ul class="mt-6 grid grid-cols-4 gap-3">
            <li v-for="rarete in raretes" :key="rarete.slug" class="text-center">
              <div class="relative mx-auto size-14">
                <img :src="cadreRareteUrl(rarete.slug)" alt="" class="absolute inset-0 size-full" loading="lazy" />
                <img :src="equipementUrl(rarete.objet)" alt="" class="absolute inset-2 size-10" loading="lazy" />
              </div>
              <span class="mt-1 block text-xs text-muted-foreground">{{ rarete.nom }}</span>
            </li>
          </ul>
          <ul class="mt-6 flex flex-wrap gap-2">
            <li v-for="grade in grades" :key="grade">
              <img :src="gradeUrl(grade)" :alt="`Grade ${grade}`" class="size-8" loading="lazy" />
            </li>
          </ul>
        </article>
      </div>
    </div>
  </section>
</template>
