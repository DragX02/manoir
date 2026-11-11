<script setup lang="ts">
import { Menu, X } from '@lucide/vue'
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import logo from '@/assets/marque/logo.svg'
import { Button, buttonVariants } from '@/components/ui/button'
import { liensSections } from '@/data/navigation'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const router = useRouter()

async function seDeconnecter() {
  fermerMenu()
  await session.seDeconnecter()
  await router.push('/')
}

// --- Menu mobile ---
const menuOuvert = ref(false)
const boutonMenu = ref<HTMLButtonElement | null>(null)

function basculerMenu() {
  menuOuvert.value = !menuOuvert.value
}

// Ferme le menu. Avec `rendreLeFocus`, le focus revient sur le bouton (cas de la touche Échap).
function fermerMenu(rendreLeFocus = false) {
  if (!menuOuvert.value) return
  menuOuvert.value = false
  if (rendreLeFocus) boutonMenu.value?.focus()
}
</script>

<template>
  <header
    class="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur"
    @keydown.esc="fermerMenu(true)"
  >
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
      <RouterLink to="/" aria-label="Le Manoir Valcourt, accueil">
        <img :src="logo" alt="Le Manoir" width="287" height="64" class="h-9 w-auto" />
      </RouterLink>

      <!-- Navigation sur grand écran -->
      <nav aria-label="Sections de la page" class="hidden items-center gap-5 lg:flex">
        <a
          v-for="lien in liensSections"
          :key="lien.href"
          :href="lien.href"
          class="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {{ lien.texte }}
        </a>
      </nav>

      <div class="flex items-center gap-2">
        <template v-if="session.utilisateur">
          <span class="hidden text-sm text-muted-foreground lg:inline">
            {{ session.utilisateur.pseudo }}
          </span>
          <Button variant="outline" size="sm" class="hidden lg:inline-flex" @click="seDeconnecter">
            Se déconnecter
          </Button>
        </template>
        <template v-else>
          <Button as-child variant="ghost" size="sm" class="hidden lg:inline-flex">
            <RouterLink to="/connexion">Se connecter</RouterLink>
          </Button>
          <Button as-child size="sm">
            <RouterLink to="/inscription">Jouer</RouterLink>
          </Button>
        </template>

        <!-- Bouton du menu : visible seulement sur téléphone. -->
        <button
          ref="boutonMenu"
          type="button"
          :class="[buttonVariants({ variant: 'outline', size: 'icon' }), 'lg:hidden']"
          :aria-label="menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'"
          :aria-expanded="menuOuvert"
          aria-controls="menu-mobile"
          @click="basculerMenu"
        >
          <X v-if="menuOuvert" aria-hidden="true" />
          <Menu v-else aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- Panneau du menu mobile : posé sous l'en-tête, sans décaler le contenu. -->
    <div
      v-show="menuOuvert"
      id="menu-mobile"
      class="absolute inset-x-0 top-full border-b border-border bg-background lg:hidden"
    >
      <nav aria-label="Menu principal" class="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4">
        <a
          v-for="lien in liensSections"
          :key="lien.href"
          :href="lien.href"
          class="rounded-md px-3 py-3 text-foreground hover:bg-accent"
          @click="fermerMenu()"
        >
          {{ lien.texte }}
        </a>
        <button
          v-if="session.utilisateur"
          type="button"
          class="rounded-md px-3 py-3 text-left text-foreground hover:bg-accent"
          @click="seDeconnecter"
        >
          Se déconnecter ({{ session.utilisateur.pseudo }})
        </button>
        <RouterLink
          v-else
          to="/connexion"
          class="rounded-md px-3 py-3 text-foreground hover:bg-accent"
          @click="fermerMenu()"
        >
          Se connecter
        </RouterLink>
      </nav>
    </div>
  </header>
</template>
