<script setup lang="ts">
import ApparitionAuDefilement from '@/components/landing/ApparitionAuDefilement.vue'
import AvertissementsSection from '@/components/landing/AvertissementsSection.vue'
import CommentCaMarcheSection from '@/components/landing/CommentCaMarcheSection.vue'
import EnigmesSection from '@/components/landing/EnigmesSection.vue'
import FaqSection from '@/components/landing/FaqSection.vue'
import FooterSection from '@/components/landing/FooterSection.vue'
import HeroSection from '@/components/landing/HeroSection.vue'
import LandingHeader from '@/components/landing/LandingHeader.vue'
import PrincipeSection from '@/components/landing/PrincipeSection.vue'
import ProgressionSection from '@/components/landing/ProgressionSection.vue'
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
    <ApparitionAuDefilement><CommentCaMarcheSection /></ApparitionAuDefilement>
    <ApparitionAuDefilement><PrincipeSection /></ApparitionAuDefilement>
    <ApparitionAuDefilement><EnigmesSection /></ApparitionAuDefilement>
    <ApparitionAuDefilement><ProgressionSection /></ApparitionAuDefilement>
    <ApparitionAuDefilement><TarifsSection /></ApparitionAuDefilement>
    <ApparitionAuDefilement><FaqSection /></ApparitionAuDefilement>
    <ApparitionAuDefilement><AvertissementsSection /></ApparitionAuDefilement>
  </main>

  <FooterSection />
</template>
