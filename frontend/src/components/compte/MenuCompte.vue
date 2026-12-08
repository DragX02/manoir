<script setup lang="ts">
import { ChevronDown, LogOut, Shield, User } from '@lucide/vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'reka-ui'
import { RouterLink, useRouter } from 'vue-router'

import { buttonVariants } from '@/components/ui/button'
import { useSessionStore } from '@/stores/session'

const session = useSessionStore()
const router = useRouter()

const classeItem =
  'flex cursor-default items-center gap-2 rounded-sm px-3 py-2 text-sm outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground'

async function seDeconnecter() {
  try {
    await session.seDeconnecter()
  } catch {
    // Le serveur n'a pas répondu : le store a déjà oublié le joueur, on retourne à l'accueil.
  }
  await router.push('/')
}
</script>

<template>
  <DropdownMenuRoot v-if="session.utilisateur">
    <DropdownMenuTrigger :class="buttonVariants({ variant: 'outline', size: 'sm' })">
      <User aria-hidden="true" />
      <!-- Sur téléphone, seule l'icône reste visible ; le pseudo reste lu par les lecteurs d'écran. -->
      <span class="sr-only sm:not-sr-only">{{ session.utilisateur.pseudo }}</span>
      <ChevronDown aria-hidden="true" />
    </DropdownMenuTrigger>

    <DropdownMenuPortal>
      <DropdownMenuContent
        align="end"
        :side-offset="8"
        class="z-50 min-w-48 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md"
      >
        <DropdownMenuItem as-child :class="classeItem">
          <RouterLink to="/compte"><User class="size-4" aria-hidden="true" />Mon compte</RouterLink>
        </DropdownMenuItem>
        <DropdownMenuItem v-if="session.utilisateur.est_admin" as-child :class="classeItem">
          <RouterLink to="/tableau-admin">
            <Shield class="size-4" aria-hidden="true" />Administration
          </RouterLink>
        </DropdownMenuItem>
        <DropdownMenuSeparator class="-mx-1 my-1 h-px bg-border" />
        <DropdownMenuItem :class="classeItem" @select="seDeconnecter">
          <LogOut class="size-4" aria-hidden="true" />
          Se déconnecter
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
