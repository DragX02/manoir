<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

// Énigme FICTIVE, écrite en dur : la démo n'appelle ni le serveur ni l'IA.
// `solution` : true = levier relevé, false = levier baissé.
const enigme = {
  titre: 'La herse de la crypte',
  texte:
    'Sous la voûte, une herse de fer barre le passage. Trois leviers rouillés sortent du mur, à peine éclairés par une bougie mourante. Une gravure tremble dans la pierre : « Les extrêmes s’élèvent, le centre se tait. »',
  indices: [
    'Le premier et le dernier levier font la même chose.',
    'Le levier du milieu reste baissé.',
    'Relève le premier et le troisième levier.',
  ],
  victoire:
    'La herse remonte dans un grincement d’os. Devant toi, l’escalier s’enfonce dans le noir.',
  echec: 'Les leviers claquent, mais la herse ne bouge pas.',
  solution: [true, false, true],
}

type Etat = 'attente' | 'ecriture' | 'jeu' | 'victoire'

const etat = ref<Etat>('attente')
const texteAffiche = ref('')
const leviers = ref([false, false, false])
const indicesVus = ref(0)
const echec = ref(false)

let minuteur: number | undefined

function arreterEcriture() {
  window.clearInterval(minuteur)
}

// Lance la démo : le texte s'écrit petit à petit, comme si l'IA le rédigeait.
function lancer() {
  arreterEcriture()
  leviers.value = [false, false, false]
  indicesVus.value = 0
  echec.value = false

  // Si l'utilisateur réduit les animations, on affiche tout le texte d'un coup.
  const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduit) {
    texteAffiche.value = enigme.texte
    etat.value = 'jeu'
    return
  }

  texteAffiche.value = ''
  etat.value = 'ecriture'
  let nbCaracteres = 0
  minuteur = window.setInterval(() => {
    nbCaracteres += 2
    texteAffiche.value = enigme.texte.slice(0, nbCaracteres)
    if (nbCaracteres >= enigme.texte.length) {
      arreterEcriture()
      etat.value = 'jeu'
    }
  }, 25)
}

function basculer(index: number) {
  leviers.value[index] = !leviers.value[index]
  echec.value = false
}

function verifier() {
  const juste = leviers.value.every((haut, i) => haut === enigme.solution[i])
  if (juste) {
    etat.value = 'victoire'
  } else {
    echec.value = true
  }
}

function demanderIndice() {
  if (indicesVus.value < enigme.indices.length) indicesVus.value++
}

function recommencer() {
  arreterEcriture()
  etat.value = 'attente'
}

onBeforeUnmount(arreterEcriture)
</script>

<template>
  <Card>
    <CardContent>
      <Badge variant="outline" class="border-bougie px-3 py-1 text-sm text-bougie">
        Démonstration fictive
      </Badge>

      <!-- Départ -->
      <div v-if="etat === 'attente'" class="mt-4">
        <p class="text-muted-foreground">
          Teste le principe : le code fabrique un mécanisme, l’IA écrit son habillage.
        </p>
        <Button class="mt-4" @click="lancer">Générer une énigme</Button>
      </div>

      <!-- Énigme -->
      <div v-else class="mt-4">
        <h3 class="text-2xl font-semibold">{{ enigme.titre }}</h3>

        <!-- Le texte qui s'écrit est masqué aux lecteurs d'écran : ils lisent la version complète. -->
        <p class="narration mt-3" aria-hidden="true">{{ texteAffiche }}</p>
        <p class="sr-only">{{ enigme.texte }}</p>

        <p class="mt-6 text-sm text-muted-foreground">
          Mécanisme fabriqué par le code : 3 leviers.
        </p>
        <div class="mt-2 flex gap-4">
          <button
            v-for="(haut, index) in leviers"
            :key="index"
            type="button"
            :disabled="etat !== 'jeu'"
            :aria-label="`Levier ${index + 1}, ${haut ? 'relevé' : 'baissé'}`"
            class="flex flex-col items-center gap-2 rounded-md p-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            @click="basculer(index)"
          >
            <!-- Rail du levier ; la poignée glisse du haut vers le bas. -->
            <span class="relative h-24 w-8 rounded-full border border-border bg-secondary">
              <span
                class="absolute left-1/2 top-1 size-6 -translate-x-1/2 rounded-full bg-primary motion-safe:transition-transform"
                :class="haut ? 'translate-y-0' : 'translate-y-16'"
              ></span>
            </span>
            <span class="text-sm">Levier {{ index + 1 }}</span>
          </button>
        </div>

        <ol v-if="indicesVus > 0" class="mt-4 space-y-1 text-sm text-muted-foreground">
          <li v-for="(indice, i) in enigme.indices.slice(0, indicesVus)" :key="indice">
            Indice {{ i + 1 }} : {{ indice }}
          </li>
        </ol>

        <div v-if="etat !== 'victoire'" class="mt-6 flex flex-wrap gap-3">
          <Button :disabled="etat !== 'jeu'" @click="verifier">Vérifier</Button>
          <Button
            variant="outline"
            :disabled="etat !== 'jeu' || indicesVus >= enigme.indices.length"
            @click="demanderIndice"
          >
            Indice ({{ indicesVus }}/{{ enigme.indices.length }})
          </Button>
        </div>

        <!-- Annoncé par les lecteurs d'écran à chaque changement. -->
        <div role="status" aria-live="polite" class="mt-4">
          <p v-if="echec" class="text-muted-foreground">{{ enigme.echec }}</p>
          <template v-if="etat === 'victoire'">
            <p class="narration">{{ enigme.victoire }}</p>
            <p class="mt-2 text-sm text-muted-foreground">
              Énigme résolue
              {{
                indicesVus === 0
                  ? 'sans indice'
                  : `avec ${indicesVus} indice${indicesVus > 1 ? 's' : ''}`
              }}.
            </p>
            <Button class="mt-4" variant="outline" @click="recommencer">Recommencer</Button>
          </template>
        </div>
      </div>

      <p class="mt-6 text-sm text-muted-foreground">
        Ici, la solution est dans la page pour l’exemple. Dans le vrai jeu, c’est le serveur qui
        vérifie ta réponse : ton navigateur ne la reçoit jamais.
      </p>
    </CardContent>
  </Card>
</template>
