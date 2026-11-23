<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  donnees: { gauche: number[]; objets: { id: number; masse: number }[] }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { choix: number[] }] }>()

const choix = ref<number[]>([])
const gauche = computed(() => props.donnees.gauche.reduce((a, b) => a + b, 0))
const droite = computed(() => choix.value.reduce((a, i) => a + props.donnees.objets[i]!.masse, 0))
const angle = computed(() => Math.max(-14, Math.min(14, (droite.value - gauche.value) * 1.5)))

function basculer(id: number) {
  if (props.bloque) return
  choix.value = choix.value.includes(id)
    ? choix.value.filter((x) => x !== id)
    : [...choix.value, id]
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Posez sur le plateau de droite des objets dont le poids total équilibre celui de gauche.
    </p>
    <svg
      class="balance"
      viewBox="0 0 320 170"
      role="img"
      :aria-label="`Gauche ${gauche}, droite ${droite}`"
    >
      <path d="M160 40V150M120 158H200" stroke="#7a6e60" stroke-width="6" stroke-linecap="round" />
      <g
        :style="{
          transform: `rotate(${angle}deg)`,
          transformOrigin: '160px 40px',
          transition: 'transform 500ms cubic-bezier(.3,1.5,.6,1)',
        }"
      >
        <path d="M40 40H280" stroke="#9a8e7e" stroke-width="5" stroke-linecap="round" />
        <path
          d="M40 40L20 90H60ZM280 40L260 90H300Z"
          fill="none"
          stroke="#7a6e60"
          stroke-width="2"
        />
        <path d="M14 90H66L58 100H22ZM254 90H306L298 100H262Z" fill="#5a4426" />
        <text
          x="40"
          y="84"
          text-anchor="middle"
          fill="#f5ce85"
          font-size="15"
          font-family="Georgia"
        >
          {{ gauche }}
        </text>
        <text
          x="280"
          y="84"
          text-anchor="middle"
          :fill="droite === gauche ? '#7fe08a' : '#f5ce85'"
          font-size="15"
          font-family="Georgia"
        >
          {{ droite }}
        </text>
      </g>
      <circle cx="160" cy="40" r="7" fill="#b3122a" />
    </svg>
    <div class="objets">
      <button
        v-for="o in donnees.objets"
        :key="o.id"
        type="button"
        class="enigme-bouton objet"
        :class="{ pose: choix.includes(o.id) }"
        :aria-pressed="choix.includes(o.id)"
        :disabled="bloque"
        @click="basculer(o.id)"
      >
        <span>{{ noms[o.id] ?? `Objet ${o.id + 1}` }}</span>
        <strong>{{ o.masse }}</strong>
      </button>
    </div>
    <button
      class="enigme-bouton principal"
      :disabled="bloque || !choix.length"
      @click="emit('reponse', { choix })"
    >
      Valider l’équilibre
    </button>
  </div>
</template>

<style scoped>
.balance {
  width: min(360px, 100%);
  height: auto;
}

.objets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 0.5rem;
  width: min(560px, 100%);
}

.objet {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  text-align: left;
}

.objet strong {
  color: #f5ce85;
  font-variant-numeric: tabular-nums;
}

.pose {
  border-color: #d7263d;
  background: #3a0a10;
}
</style>
