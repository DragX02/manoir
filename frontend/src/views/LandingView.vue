<script setup lang="ts">
import AvertissementsSection from '@/components/landing/AvertissementsSection.vue'
import CommentCaMarcheSection from '@/components/landing/CommentCaMarcheSection.vue'
import FooterSection from '@/components/landing/FooterSection.vue'
import FonctionnalitesSection from '@/components/landing/FonctionnalitesSection.vue'
import HeroSection from '@/components/landing/HeroSection.vue'
import LandingHeader from '@/components/landing/LandingHeader.vue'
import ManoirSection from '@/components/landing/ManoirSection.vue'
import TarifsSection from '@/components/landing/TarifsSection.vue'
</script>

<template>
  <!-- Lien d'évitement : invisible, il apparaît au focus clavier (touche Tab). -->
  <a
    href="#contenu"
    class="sr-only z-[60] rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
  >
    Aller au contenu
  </a>

  <LandingHeader />

  <main id="contenu" tabindex="-1" class="outline-none">
    <HeroSection />
    <CommentCaMarcheSection />
    <ManoirSection />
    <FonctionnalitesSection />
    <TarifsSection />
    <AvertissementsSection />
  </main>

  <FooterSection />
</template>
