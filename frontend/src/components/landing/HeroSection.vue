<script setup lang="ts">
import { RouterLink } from 'vue-router'

import logo from '@/assets/marque/logo.svg'
import { Button } from '@/components/ui/button'
import { pieceUrl } from '@/lib/images'
</script>

<template>
  <section class="relative isolate flex min-h-[85vh] items-center overflow-hidden">
    <!-- Illustration décorative : le texte de la section porte déjà le sens, donc alt vide. -->
    <img
      :src="pieceUrl('hall')"
      alt=""
      class="absolute inset-0 -z-20 size-full object-cover"
    />
    <!-- Voile sombre pour garder un bon contraste avec le texte. -->
    <div
      class="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/70 to-background/50"
    ></div>

    <div class="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-4 py-20 text-center">
      <img :src="logo" alt="Le Manoir Valcourt" class="h-16 w-auto sm:h-20" />

      <h1 class="max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl">
        Réveillez-vous. Survivez jusqu'à l'aube.
      </h1>

      <p class="narration max-w-2xl">
        Une plaie au cou, la porte d'entrée verrouillée, et le comte Edmond Valcourt devenu vampire.
        Trouvez la grande clé de fer avant qu'il ne vous trouve.
      </p>

      <p class="max-w-xl text-muted-foreground">
        Un escape game dark fantasy qui se joue en langage libre : vous écrivez ce que vous faites,
        l'IA le raconte.
      </p>

      <div class="mt-2 flex flex-col gap-3 sm:flex-row">
        <Button as-child size="lg">
          <RouterLink to="/inscription">Jouer</RouterLink>
        </Button>
        <Button as-child size="lg" variant="outline">
          <RouterLink to="/connexion">Se connecter</RouterLink>
        </Button>
      </div>
    </div>
  </section>
</template>
