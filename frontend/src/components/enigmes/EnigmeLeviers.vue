<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{
  donnees: { leviers: number; lampes: number; effets: number[][]; cible: number[] }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { etats: number[] }] }>()

const etats = ref(Array.from({ length: props.donnees.leviers }, () => 0))
const lampes = computed(() => {
  const l = Array.from({ length: props.donnees.lampes }, () => 0)
  etats.value.forEach((e, i) => {
    if (e) for (const x of props.donnees.effets[i]!) l[x] = (l[x] ?? 0) ^ 1
  })
  return l
})
const resolu = computed(() => lampes.value.every((v, i) => v === props.donnees.cible[i]))

function actionner(i: number) {
  if (props.bloque || resolu.value) return
  etats.value[i] = etats.value[i] ? 0 : 1
  if (resolu.value) emit('reponse', { etats: etats.value })
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Le motif gravé au-dessus montre quelles lanternes doivent brûler. Chaque levier en allume ou
      en éteint plusieurs.
    </p>
    <div class="rangee modele" aria-label="Motif à reproduire">
      <span v-for="(c, i) in donnees.cible" :key="i" class="pastille" :class="{ allumee: c }" />
    </div>
    <div class="rangee" :class="{ 'enigme-juste': resolu }" aria-label="Lanternes">
      <span v-for="(l, i) in lampes" :key="i" class="lanterne" :class="{ allumee: l }" />
    </div>
    <div class="rangee">
      <button
        v-for="(e, i) in etats"
        :key="i"
        type="button"
        class="levier"
        :class="{ abaisse: e }"
        :aria-pressed="!!e"
        :aria-label="`Levier ${i + 1}`"
        :disabled="bloque"
        @click="actionner(i)"
      >
        <span class="manche" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.rangee {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.9rem;
}

.modele {
  padding: 0.4rem 0.8rem;
  border: 1px solid #4a3a33;
  border-radius: 4px;
  background: #1c1615;
}

.pastille {
  width: 14px;
  height: 14px;
  border: 1px solid #6a5a4a;
  border-radius: 50%;
}

.pastille.allumee {
  background: #f5ce85;
}

.lanterne {
  width: 34px;
  height: 46px;
  border: 3px solid #4e4a46;
  border-radius: 6px 6px 3px 3px;
  background: #141010;
  transition:
    background 200ms ease,
    box-shadow 200ms ease;
}

.lanterne.allumee {
  background: radial-gradient(circle at 50% 55%, #fff3d6, #f5ce85 40%, #a0661c);
  box-shadow: 0 0 22px 6px rgb(245 206 133 / 0.45);
}

.levier {
  position: relative;
  width: 40px;
  height: 80px;
  padding: 0;
  border: 2px solid #3a2a26;
  border-radius: 6px;
  background: #1a1214;
  cursor: pointer;
  touch-action: manipulation;
}

.manche {
  position: absolute;
  left: 50%;
  bottom: 12px;
  width: 8px;
  height: 52px;
  border-radius: 4px;
  background: linear-gradient(90deg, #7a756f, #bdb8b0);
  transform: translateX(-50%) rotate(-28deg);
  transform-origin: 50% 100%;
  transition: transform 250ms cubic-bezier(0.3, 1.5, 0.6, 1);
}

.manche::after {
  content: '';
  position: absolute;
  top: -8px;
  left: 50%;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #b3122a;
  transform: translateX(-50%);
}

.abaisse .manche {
  transform: translateX(-50%) rotate(28deg);
}
</style>
