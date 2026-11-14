<script setup lang="ts">
import { computed, ref } from 'vue'

type Coup =
  { action: 'remplir' | 'vider'; r: number } | { action: 'verser'; de: number; vers: number }

const props = defineProps<{
  donnees: { capacites: number[]; cible: number }
  noms: string[]
  bloque: boolean
}>()
const emit = defineEmits<{ reponse: [valeur: { coups: Coup[] }] }>()

const niveaux = ref(props.donnees.capacites.map(() => 0))
const coups = ref<Coup[]>([])
const source = ref<number | null>(null)
const resolu = computed(() => niveaux.value.includes(props.donnees.cible))
const max = Math.max(...props.donnees.capacites)

function jouer(coup: Coup) {
  if (props.bloque || resolu.value) return
  const n = [...niveaux.value]
  const c = props.donnees.capacites
  if (coup.action === 'remplir') n[coup.r] = c[coup.r]!
  if (coup.action === 'vider') n[coup.r] = 0
  if (coup.action === 'verser') {
    const q = Math.min(n[coup.de]!, c[coup.vers]! - n[coup.vers]!)
    n[coup.de]! -= q
    n[coup.vers]! += q
  }
  niveaux.value = n
  coups.value.push(coup)
  source.value = null
  if (resolu.value) emit('reponse', { coups: coups.value })
}

function choisir(i: number) {
  if (source.value === null) source.value = i
  else if (source.value === i) source.value = null
  else jouer({ action: 'verser', de: source.value, vers: i })
}

function recommencer() {
  niveaux.value = props.donnees.capacites.map(() => 0)
  coups.value = []
  source.value = null
}
</script>

<template>
  <div class="enigme-zone">
    <p class="enigme-consigne">
      Obtenez exactement
      <strong>{{ donnees.cible }} litre{{ donnees.cible > 1 ? 's' : '' }}</strong> dans un
      récipient. Pour verser, touchez le récipient source puis le récipient cible.
    </p>
    <div class="recipients">
      <div v-for="(cap, i) in donnees.capacites" :key="i" class="recipient">
        <button
          type="button"
          class="cuve"
          :class="{ source: source === i, atteint: niveaux[i] === donnees.cible }"
          :style="{ height: `${60 + (cap / max) * 140}px` }"
          :aria-label="`${noms[i] ?? 'Récipient'} : ${niveaux[i]} sur ${cap} litres`"
          :disabled="bloque"
          @click="choisir(i)"
        >
          <span class="sang" :style="{ height: `${(niveaux[i]! / cap) * 100}%` }" />
          <span class="mesure">{{ niveaux[i] }} / {{ cap }}</span>
        </button>
        <span class="nom">{{ noms[i] ?? `Récipient ${i + 1}` }}</span>
        <div class="enigme-ligne">
          <button
            type="button"
            class="enigme-bouton petit"
            :disabled="bloque"
            @click="jouer({ action: 'remplir', r: i })"
          >
            Remplir
          </button>
          <button
            type="button"
            class="enigme-bouton petit"
            :disabled="bloque"
            @click="jouer({ action: 'vider', r: i })"
          >
            Vider
          </button>
        </div>
      </div>
    </div>
    <div class="enigme-ligne">
      <span>{{ coups.length }} actions</span>
      <button type="button" class="enigme-bouton" :disabled="bloque" @click="recommencer">
        Recommencer
      </button>
    </div>
  </div>
</template>

<style scoped>
.recipients {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-end;
  gap: 1.5rem;
}

.recipient {
  display: grid;
  justify-items: center;
  gap: 0.4rem;
}

.cuve {
  position: relative;
  width: 84px;
  overflow: hidden;
  padding: 0;
  border: 2px solid #7a6e60;
  border-top-width: 1px;
  border-radius: 4px 4px 14px 14px;
  background: rgb(159 180 201 / 0.08);
  cursor: pointer;
  touch-action: manipulation;
}

.cuve.source {
  border-color: #f5ce85;
  box-shadow: 0 0 14px rgb(245 206 133 / 0.4);
}

.cuve.atteint {
  border-color: #7fe08a;
}

.sang {
  position: absolute;
  inset: auto 0 0 0;
  background: linear-gradient(180deg, #d7263d, #7a0f18);
  transition: height 450ms cubic-bezier(0.22, 1, 0.36, 1);
}

.mesure {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-variant-numeric: tabular-nums;
  color: #f2ece0;
  text-shadow: 0 1px 3px #000;
}

.nom {
  max-width: 120px;
  font-size: 0.8rem;
  text-align: center;
  color: #cfc2ad;
}

.petit {
  padding: 0.35rem 0.6rem;
  font-size: 0.8rem;
}
</style>
