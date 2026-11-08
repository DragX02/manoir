<script setup lang="ts">
import { RouterLink } from 'vue-router'

import embleme from '@/assets/marque/embleme.svg'
import coulure from '@/assets/ui/coulure-bord.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
</script>

<template>
  <section class="relative isolate flex min-h-[85svh] items-center overflow-hidden">
    <!-- Fond décoratif : tout ce bloc est ignoré par les lecteurs d'écran. -->
    <div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10">
      <!-- Brume : deux nappes très pâles qui dérivent lentement. -->
      <div class="brume brume-haut"></div>
      <div class="brume brume-bas"></div>

      <!-- Halo de bougie, derrière le texte. -->
      <div class="absolute inset-0 flex items-center justify-center">
        <div class="halo"></div>
      </div>

      <!-- Coulure de sang en haut de la section. -->
      <img
        :src="coulure"
        alt=""
        width="1600"
        height="220"
        class="absolute inset-x-0 top-0 h-20 w-full object-cover object-left-top opacity-90 sm:h-32 lg:h-40"
      />

      <!-- Dégradé vers le fond, pour enchaîner avec la section suivante. -->
      <div
        class="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background to-transparent"
      ></div>
    </div>

    <div class="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 px-4 py-24 text-center">
      <img
        :src="embleme"
        alt=""
        width="64"
        height="64"
        class="apparait size-16"
        style="--delai: 0s"
      />

      <Badge
        variant="outline"
        class="apparait border-sang bg-card/70 px-4 py-1 text-sm text-foreground"
        style="--delai: 0.1s"
      >
        18+ · Contenu gore explicite
      </Badge>

      <h1 class="apparait text-4xl font-semibold leading-tight sm:text-6xl" style="--delai: 0.2s">
        Choisis ton thème. L'IA écrit les énigmes.
      </h1>

      <p class="narration apparait max-w-2xl" style="--delai: 0.4s">
        Donne le décor, « la crypte de la comtesse » par exemple, et l'IA met en scène des énigmes à
        résoudre sur ordinateur comme sur téléphone.
      </p>

      <p class="apparait max-w-xl text-muted-foreground" style="--delai: 0.5s">
        Le code fabrique l'énigme et sa solution, l'IA l'habille. Tu cherches, tu gagnes des points,
        tu montes de niveau.
      </p>

      <div class="apparait mt-2 flex flex-col gap-3 sm:flex-row" style="--delai: 0.6s">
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

<style scoped>
/* Version fixe (sans animation) : c'est ce que voit quelqu'un qui réduit les animations. */
.halo {
  width: min(70rem, 150vw);
  aspect-ratio: 1;
  border-radius: 9999px;
  background: radial-gradient(
    closest-side,
    color-mix(in oklch, var(--bougie) 26%, transparent),
    color-mix(in oklch, var(--sang) 16%, transparent) 55%,
    transparent
  );
}

.brume {
  position: absolute;
  left: -10%;
  width: 120%;
  height: 45%;
  background: radial-gradient(
    ellipse at center,
    color-mix(in oklch, var(--os) 7%, transparent),
    transparent 70%
  );
}
.brume-haut {
  top: 10%;
}
.brume-bas {
  top: 50%;
}

/* Animations : seulement si l'utilisateur n'a pas demandé de les réduire.
   On n'anime que opacity et transform, ce qui reste léger pour le navigateur. */
@media (prefers-reduced-motion: no-preference) {
  .halo {
    animation: vacille 5s ease-in-out infinite;
  }
  .brume-haut {
    animation: derive 30s ease-in-out infinite alternate;
  }
  .brume-bas {
    animation: derive 40s ease-in-out infinite alternate-reverse;
  }
  .apparait {
    animation: apparait 0.8s ease-out both;
    animation-delay: var(--delai, 0s);
  }

  @keyframes vacille {
    0%,
    100% {
      opacity: 0.85;
      transform: scale(1);
    }
    30% {
      opacity: 1;
      transform: scale(1.04);
    }
    55% {
      opacity: 0.8;
      transform: scale(0.98);
    }
    80% {
      opacity: 0.95;
      transform: scale(1.02);
    }
  }
  @keyframes derive {
    from {
      transform: translateX(-6%);
    }
    to {
      transform: translateX(6%);
    }
  }
  @keyframes apparait {
    from {
      opacity: 0;
      transform: translateY(12px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
}
</style>
