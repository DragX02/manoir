<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  donnees: {
    image: string
    x: number
    y: number
    rayon: number
    longueur: number
    opacite: number
    code: string
  }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { code: string }] }>()

const images = Object.fromEntries(
  Object.entries(import.meta.glob('@/assets/pieces/*.svg', { eager: true, import: 'default' })).map(
    ([c, u]) => [c.split('/').pop()!.replace('.svg', ''), u as string],
  ),
)

const trouve = ref(false)
const clic = ref<{ x: number; y: number } | null>(null)
const code = ref('')

function examiner(evenement: MouseEvent) {
  const r = (evenement.currentTarget as HTMLElement).getBoundingClientRect()
  const x = ((evenement.clientX - r.left) / r.width) * 100
  const y = ((evenement.clientY - r.top) / r.height) * 100
  clic.value = { x, y }
  if (
    Math.hypot(x - props.donnees.x, (y - props.donnees.y) * (9 / 16)) <=
    props.donnees.rayon * 1.6
  )
    trouve.value = true
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Fouillez le décor du regard. Cliquez là où quelque chose est gravé.
    </p>
    <div class="decor" role="button" tabindex="0" aria-label="Décor à fouiller" @click="examiner">
      <img :src="images[donnees.image]" alt="" draggable="false" />
      <span
        class="gravure"
        :class="{ revelee: trouve }"
        :style="{
          left: `${donnees.x}%`,
          top: `${donnees.y}%`,
          opacity: trouve ? 1 : donnees.opacite,
        }"
        >{{ donnees.code }}</span
      >
      <span
        v-if="clic"
        :key="`${clic.x}-${clic.y}`"
        class="onde"
        :style="{ left: `${clic.x}%`, top: `${clic.y}%` }"
      />
    </div>
    <p v-if="trouve" class="enigme-consigne">Une inscription apparaît sous vos doigts.</p>
    <form class="enigme-ligne" @submit.prevent="emit('reponse', { code })">
      <label class="sr" for="code-cache">Code</label>
      <input
        id="code-cache"
        v-model="code"
        class="enigme-saisie"
        inputmode="numeric"
        :maxlength="donnees.longueur"
        :placeholder="'•'.repeat(donnees.longueur)"
        :disabled="bloque"
      />
      <button
        class="enigme-bouton principal"
        :disabled="bloque || code.length !== donnees.longueur"
      >
        Valider
      </button>
    </form>
  </div>
</template>

<style scoped>
.decor {
  position: relative;
  width: min(720px, 100%);
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border: 1px solid #3a2a26;
  border-radius: 6px;
  cursor: zoom-in;
}

.decor img {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;
}

.gravure {
  position: absolute;
  transform: translate(-50%, -50%);
  font-family: Georgia, serif;
  font-size: clamp(0.55rem, 1.4vw, 0.85rem);
  letter-spacing: 0.15em;
  color: #c9bba3;
  text-shadow: 0 0 2px #000;
  pointer-events: none;
  transition:
    opacity 600ms ease,
    font-size 600ms ease,
    color 600ms ease;
}

.gravure.revelee {
  font-size: clamp(1rem, 3vw, 1.6rem);
  color: #f5ce85;
  text-shadow: 0 0 12px rgb(245 206 133 / 0.8);
}

.onde {
  position: absolute;
  width: 40px;
  height: 40px;
  border: 2px solid rgb(245 206 133 / 0.7);
  border-radius: 50%;
  transform: translate(-50%, -50%);
  animation: onde 600ms ease-out forwards;
  pointer-events: none;
}

@keyframes onde {
  from {
    transform: translate(-50%, -50%) scale(0.3);
    opacity: 1;
  }
  to {
    transform: translate(-50%, -50%) scale(1.6);
    opacity: 0;
  }
}

.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
