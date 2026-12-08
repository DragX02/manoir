<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import type { Effet } from '@/lib/themes'

const props = defineProps<{
  effet: Effet
  titre?: string
  phrases?: string[]
}>()

const PHRASES: Record<Effet, string[]> = {
  bougies: [
    'Une flamme vacille, une porte grince au loin…',
    'La cire coule, le manoir trace un nouveau piège…',
    'Les ombres dansent autour de la prochaine énigme…',
  ],
  brume: [
    'La brume se lève et dessine un passage…',
    'Quelque chose se forme dans le brouillard…',
    'Des silhouettes s’effacent, une énigme apparaît…',
  ],
  givre: [
    'Le givre grave des signes sur la vitre…',
    'Un souffle glacé fige la prochaine énigme…',
    'La glace craque, un secret s’y dessine…',
  ],
}

const phrases = computed(() =>
  props.phrases?.length ? props.phrases : (PHRASES[props.effet] ?? PHRASES.bougies),
)
const indice = ref(0)
let minuteur: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  minuteur = setInterval(() => (indice.value = (indice.value + 1) % phrases.value.length), 2600)
})

onBeforeUnmount(() => clearInterval(minuteur))
</script>

<template>
  <div class="attente" :class="`effet-${effet}`" role="status" aria-live="polite">
    <div class="scene" aria-hidden="true">
      <template v-if="effet === 'bougies'">
        <span v-for="i in 3" :key="i" class="bougie" :style="{ '--i': i }">
          <span class="halo" />
          <span class="flamme" />
          <span class="cire" />
        </span>
      </template>
      <template v-else-if="effet === 'brume'">
        <span v-for="i in 4" :key="i" class="nappe" :style="{ '--i': i }" />
        <span class="lanterne" />
      </template>
      <template v-else>
        <span class="cristal" />
        <span v-for="i in 10" :key="i" class="flocon" :style="{ '--i': i }" />
      </template>
    </div>
    <p class="titre">{{ titre ?? 'L’IA prépare l’énigme suivante…' }}</p>
    <Transition name="phrase" mode="out-in">
      <p :key="indice" class="phrase">{{ phrases[indice] }}</p>
    </Transition>
    <span class="points" aria-hidden="true"><i /><i /><i /></span>
  </div>
</template>

<style scoped>
.attente {
  display: grid;
  justify-items: center;
  gap: 0.7rem;
  padding: 1.5rem 1rem;
  text-align: center;
  color: var(--p-texte, #ecdfcc);
}

.scene {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: 1.6rem;
  width: min(280px, 80vw);
  height: 140px;
  overflow: hidden;
}

.titre {
  margin: 0;
  font-family: 'EB Garamond', Georgia, serif;
  font-size: 1.35rem;
  color: var(--p-lueur, #f0a64a);
}

.phrase {
  margin: 0;
  min-height: 1.5em;
  max-width: 36ch;
  font-family: 'EB Garamond', Georgia, serif;
  font-style: italic;
  opacity: 0.85;
}

.points {
  display: flex;
  gap: 6px;
}

.points i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--p-accent, #b3122a);
  animation: point 1.2s ease-in-out infinite;
}

.points i:nth-child(2) {
  animation-delay: 0.2s;
}

.points i:nth-child(3) {
  animation-delay: 0.4s;
}

.bougie {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: end;
  height: 100%;
}

.cire {
  width: 18px;
  height: calc(40px + var(--i) * 14px);
  border-radius: 3px 3px 2px 2px;
  background: linear-gradient(90deg, #d9cbb0, #f4ead6 45%, #b9a888);
}

.flamme {
  width: 14px;
  height: 26px;
  margin-bottom: 3px;
  border-radius: 50% 50% 45% 45% / 65% 65% 35% 35%;
  background: radial-gradient(
    ellipse at 50% 75%,
    #fff6d6,
    var(--p-lueur, #f0a64a) 55%,
    transparent 75%
  );
  transform-origin: 50% 100%;
  animation: vaciller calc(0.9s + var(--i) * 0.15s) ease-in-out infinite alternate;
}

.halo {
  position: absolute;
  bottom: calc(40px + var(--i) * 14px);
  width: 90px;
  height: 90px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    color-mix(in srgb, var(--p-lueur, #f0a64a) 45%, transparent),
    transparent 70%
  );
  transform: translateY(35%);
  animation: lueur calc(1.4s + var(--i) * 0.2s) ease-in-out infinite alternate;
}

.nappe {
  position: absolute;
  left: -60%;
  width: 220%;
  height: 46px;
  bottom: calc(var(--i) * 22px - 20px);
  border-radius: 50%;
  background: radial-gradient(
    ellipse,
    color-mix(in srgb, var(--p-texte, #ecdfcc) 22%, transparent),
    transparent 70%
  );
  filter: blur(6px);
  animation: deriver calc(5s + var(--i) * 1.3s) ease-in-out infinite alternate;
  animation-delay: calc(var(--i) * -1.1s);
}

.lanterne {
  position: absolute;
  top: 38%;
  left: 50%;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--p-lueur, #f0a64a);
  box-shadow: 0 0 30px 12px color-mix(in srgb, var(--p-lueur, #f0a64a) 50%, transparent);
  translate: -50% 0;
  animation: errer 6s ease-in-out infinite;
}

.cristal {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 90px;
  height: 90px;
  translate: -50% -50%;
  background:
    linear-gradient(0deg, transparent 47%, var(--p-lueur, #bfe4ff) 47% 53%, transparent 53%),
    linear-gradient(60deg, transparent 47%, var(--p-lueur, #bfe4ff) 47% 53%, transparent 53%),
    linear-gradient(120deg, transparent 47%, var(--p-lueur, #bfe4ff) 47% 53%, transparent 53%);
  border-radius: 50%;
  filter: drop-shadow(0 0 8px var(--p-lueur, #bfe4ff));
  animation: cristalliser 3.2s ease-in-out infinite;
}

.flocon {
  position: absolute;
  top: -10px;
  left: calc(var(--i) * 9.5%);
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--p-texte, #eef6ff);
  opacity: 0.8;
  animation: tomber calc(2.4s + var(--i) * 0.27s) linear infinite;
  animation-delay: calc(var(--i) * -0.45s);
}

.phrase-enter-active,
.phrase-leave-active {
  transition: opacity 350ms ease;
}

.phrase-enter-from,
.phrase-leave-to {
  opacity: 0;
}

@keyframes vaciller {
  0% {
    transform: scale(1, 1) rotate(-2deg);
  }
  50% {
    transform: scale(0.9, 1.12) rotate(2deg);
  }
  100% {
    transform: scale(1.05, 0.92) rotate(-1deg);
  }
}

@keyframes lueur {
  from {
    opacity: 0.55;
  }
  to {
    opacity: 1;
  }
}

@keyframes deriver {
  from {
    transform: translateX(-12%);
  }
  to {
    transform: translateX(12%);
  }
}

@keyframes errer {
  0%,
  100% {
    transform: translate(-40px, 6px);
    opacity: 0.6;
  }
  50% {
    transform: translate(40px, -8px);
    opacity: 1;
  }
}

@keyframes cristalliser {
  0% {
    transform: scale(0.4) rotate(0deg);
    opacity: 0.2;
  }
  50% {
    transform: scale(1) rotate(30deg);
    opacity: 1;
  }
  100% {
    transform: scale(0.4) rotate(60deg);
    opacity: 0.2;
  }
}

@keyframes tomber {
  to {
    transform: translate(18px, 160px);
  }
}

@keyframes point {
  0%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }
  50% {
    opacity: 1;
    transform: translateY(-4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .attente *,
  .attente *::before,
  .attente *::after {
    animation-duration: 0s !important;
    animation-iteration-count: 1 !important;
  }
}
</style>
