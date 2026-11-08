<script setup lang="ts">
import { RouterLink } from 'vue-router'

import logo from '@/assets/marque/logo.svg'
import { Button } from '@/components/ui/button'

// Les ancres correspondent aux id des sections de la page.
const liens = [
  { href: '#comment-ca-marche', texte: 'Comment ça marche' },
  { href: '#manoir', texte: 'Le manoir' },
  { href: '#fonctionnalites', texte: 'Fonctionnalités' },
  { href: '#tarifs', texte: 'Tarifs' },
]
</script>

<template>
  <header class="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur">
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
      <RouterLink to="/" aria-label="Le Manoir Valcourt, accueil">
        <img :src="logo" alt="Le Manoir" class="h-9 w-auto" />
      </RouterLink>

      <!-- Liens d'ancre : masqués sur téléphone pour garder une barre simple. -->
      <nav aria-label="Sections de la page" class="hidden items-center gap-6 md:flex">
        <a
          v-for="lien in liens"
          :key="lien.href"
          :href="lien.href"
          class="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {{ lien.texte }}
        </a>
      </nav>

      <Button as-child variant="outline" size="sm">
        <RouterLink to="/connexion">Se connecter</RouterLink>
      </Button>
    </div>
  </header>
</template>
