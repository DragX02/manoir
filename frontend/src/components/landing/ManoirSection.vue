<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { Button } from '@/components/ui/button'
import { ennemiUrl, pieceUrl } from '@/lib/images'

// Accroches courtes, volontairement sans indice sur les énigmes.
const pieces = [
  { slug: 'hall', nom: 'Grand hall', texte: 'Là où tout commence : une porte verrouillée et du sang sur les marches.' },
  { slug: 'salon', nom: 'Salon', texte: 'Des braises rougeoient encore dans la cheminée.' },
  { slug: 'cuisine', nom: 'Cuisine', texte: 'Des carcasses pendent aux crochets, et ce ne sont pas toutes des porcs.' },
  { slug: 'serre', nom: 'Serre', texte: 'La nature y a repris ses droits, au pied des cadavres.' },
  { slug: 'cave', nom: 'Cave', texte: 'Froide, humide, et pas aussi déserte qu\'elle en a l\'air.' },
  { slug: 'bibliotheque', nom: 'Bibliothèque', texte: 'Un message de sang, et des secrets derrière les rayonnages.' },
  { slug: 'bureau', nom: 'Bureau', texte: 'Une pièce cachée, bien gardée.' },
  { slug: 'couloir', nom: "Couloir de l'étage", texte: 'Des portraits lacérés et un plafond qui goutte.' },
  { slug: 'chambre', nom: 'Chambre du maître', texte: 'Un lit à baldaquin, et quelqu\'un qui vous attend.' },
  { slug: 'grenier', nom: 'Grenier', texte: 'Sous les poutres, la dernière épreuve avant la sortie.' },
]

const ennemis = [
  { slug: 'goule', nom: 'Goule affamée', texte: 'Un ancien domestique qui ronge les restes de ses maîtres.' },
  { slug: 'nuee', nom: 'Nuée de chauves-souris', texte: 'Des centaines d\'ailes et de petites dents.' },
  { slug: 'nouveau-ne', nom: 'Vampire nouveau-né', texte: 'Transformé depuis quelques nuits à peine.' },
  { slug: 'servante', nom: 'Servante exsangue', texte: 'La femme de chambre des Valcourt, griffes en avant.' },
  { slug: 'chevalier', nom: 'Chevalier vampire', texte: 'La garde personnelle du comte.' },
  { slug: 'comtesse', nom: 'Comtesse Morwen', texte: 'La maîtresse du comte, trempée de sang.' },
  { slug: 'comte', nom: 'Comte Edmond Valcourt', texte: 'Le maître du manoir, qui n\'a jamais cessé d\'avoir soif.' },
]

// --- Carrousel : défilement horizontal natif + boutons précédent / suivant ---
const piste = ref<HTMLElement | null>(null)
const peutReculer = ref(false)
const peutAvancer = ref(true)

// Active ou désactive les boutons selon la position de défilement.
function majBoutons() {
  const el = piste.value
  if (!el) return
  peutReculer.value = el.scrollLeft > 1
  peutAvancer.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
}

function defiler(sens: 1 | -1) {
  const el = piste.value
  if (!el) return
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({ left: sens * el.clientWidth * 0.8, behavior: reduit ? 'auto' : 'smooth' })
}

onMounted(() => {
  majBoutons()
  window.addEventListener('resize', majBoutons)
})
onBeforeUnmount(() => window.removeEventListener('resize', majBoutons))
</script>

<template>
  <section id="manoir" aria-labelledby="titre-manoir" class="scroll-mt-16 border-t border-border">
    <div class="mx-auto max-w-6xl px-4 py-20">
      <h2 id="titre-manoir" class="text-center text-3xl font-semibold sm:text-4xl">Le manoir</h2>
      <p class="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">
        Dix pièces à explorer, sept ennemis à affronter. Chaque porte ouverte vous rapproche de la
        sortie, ou de la mort.
      </p>

      <!-- Galerie des pièces -->
      <div class="mt-12 flex items-center justify-between gap-4">
        <h3 class="text-2xl font-semibold">Les pièces</h3>
        <div class="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Pièces précédentes"
            :disabled="!peutReculer"
            @click="defiler(-1)"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Pièces suivantes"
            :disabled="!peutAvancer"
            @click="defiler(1)"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>

      <!-- tabindex="0" : on peut faire défiler au clavier avec les flèches gauche et droite. -->
      <ul
        ref="piste"
        tabindex="0"
        aria-label="Galerie des pièces du manoir"
        class="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 focus-visible:outline-2 focus-visible:outline-ring"
        @scroll.passive="majBoutons"
      >
        <li
          v-for="piece in pieces"
          :key="piece.slug"
          class="w-[85%] shrink-0 snap-start overflow-hidden rounded-lg border border-border bg-card sm:w-[45%] lg:w-[32%]"
        >
          <img
            :src="pieceUrl(piece.slug)"
            :alt="`Illustration de la pièce : ${piece.nom}`"
            loading="lazy"
            class="aspect-video w-full object-cover"
          />
          <div class="p-4">
            <h4 class="text-lg font-semibold">{{ piece.nom }}</h4>
            <p class="mt-1 text-sm text-muted-foreground">{{ piece.texte }}</p>
          </div>
        </li>
      </ul>

      <!-- Aperçu du bestiaire -->
      <h3 class="mt-16 text-2xl font-semibold">Le bestiaire</h3>
      <ul class="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <li
          v-for="ennemi in ennemis"
          :key="ennemi.slug"
          class="overflow-hidden rounded-lg border border-border bg-card"
        >
          <img
            :src="ennemiUrl(ennemi.slug)"
            :alt="`Portrait : ${ennemi.nom}`"
            loading="lazy"
            class="aspect-[4/5] w-full object-cover"
          />
          <div class="p-3">
            <h4 class="font-semibold">{{ ennemi.nom }}</h4>
            <p class="mt-1 text-sm text-muted-foreground">{{ ennemi.texte }}</p>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
