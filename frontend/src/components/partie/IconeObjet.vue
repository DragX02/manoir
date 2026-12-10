<script setup lang="ts">
import { computed, useId } from 'vue'

import { icone } from '@/donjon/icones'
import type { Entree } from '@/donjon/sac'

const props = defineProps<{ entree: Entree }>()
const i = computed(() => icone(props.entree))
const id = useId()
const BOIS = '#6b4a2b'
const TRAIT = '#140f0b'
</script>

<template>
  <svg
    viewBox="0 0 48 48"
    class="block size-full"
    aria-hidden="true"
    :data-forme="i.forme"
    :data-inconnu="i.inconnu || undefined"
  >
    <defs>
      <radialGradient :id="`${id}-fond`" cx="50%" cy="40%" r="70%">
        <stop offset="0" :stop-color="i.cadre" stop-opacity="0.22" />
        <stop offset="1" stop-color="#0b0908" stop-opacity="0.9" />
      </radialGradient>
      <filter v-if="i.aura" :id="`${id}-aura`" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="0" stdDeviation="2.2" :flood-color="i.aura" flood-opacity="0.95" />
      </filter>
    </defs>
    <rect x="1" y="1" width="46" height="46" rx="7" :fill="`url(#${id}-fond)`" />
    <g
      :filter="i.aura ? `url(#${id}-aura)` : undefined"
      :stroke="TRAIT"
      stroke-width="1.6"
      stroke-linejoin="round"
      :opacity="i.inconnu ? 0.75 : 1"
    >
      <g v-if="i.forme === 'epee'" transform="rotate(45 24 24)">
        <path d="M24 3 L27.5 9 L27.5 29 L20.5 29 L20.5 9 Z" :fill="i.matiere" />
        <rect x="14" y="29" width="20" height="4" rx="1.5" :fill="i.accent" />
        <rect x="22" y="33" width="4" height="8" :fill="BOIS" />
        <circle cx="24" cy="43" r="2.6" :fill="i.accent" />
      </g>
      <g v-else-if="i.forme === 'hache'" transform="rotate(20 24 24)">
        <rect x="22" y="5" width="4" height="40" rx="1.5" :fill="BOIS" />
        <path d="M26 7 C37 6 42 14 42 21 C42 26 37 28 26 25 Z" :fill="i.matiere" />
        <path d="M22 10 L15 13 L22 17 Z" :fill="i.matiere" />
        <circle cx="24" cy="6" r="2" :fill="i.accent" />
      </g>
      <g v-else-if="i.forme === 'masse'" transform="rotate(25 24 24)">
        <rect x="22" y="18" width="4" height="27" rx="1.5" :fill="BOIS" />
        <path
          d="M24 2 L27 7 L33 6 L31 11 L35 15 L30 17 L30 22 L24 20 L18 22 L18 17 L13 15 L17 11 L15 6 L21 7 Z"
          :fill="i.matiere"
        />
        <circle cx="24" cy="13" r="3" :fill="i.accent" />
      </g>
      <g v-else-if="i.forme === 'baton'">
        <path d="M21 16 L27 16 L26 45 L22 45 Z" :fill="BOIS" />
        <path d="M18 17 C18 12 30 12 30 17" fill="none" :stroke="i.matiere" stroke-width="3" />
        <circle cx="24" cy="10" r="7" :fill="i.accent" />
        <circle cx="21.5" cy="7.5" r="2" fill="#fff" stroke="none" opacity="0.7" />
      </g>
      <g v-else-if="i.forme === 'tete'">
        <path
          d="M9 30 C9 15 17 8 24 8 C31 8 39 15 39 30 L39 36 L31 36 L31 27 L17 27 L17 36 L9 36 Z"
          :fill="i.matiere"
        />
        <path d="M22 4 L26 4 L26 15 L22 15 Z" :fill="i.accent" />
        <rect x="17" y="27" width="14" height="3" :fill="i.accent" />
      </g>
      <g v-else-if="i.forme === 'torse'">
        <path
          d="M14 9 L20 7 C22 11 26 11 28 7 L34 9 L41 18 L36 23 L34 21 L34 41 L14 41 L14 21 L12 23 L7 18 Z"
          :fill="i.matiere"
        />
        <path d="M24 13 L24 39" :stroke="TRAIT" />
        <circle cx="24" cy="21" r="3" :fill="i.accent" />
      </g>
      <g v-else-if="i.forme === 'mains'">
        <path
          d="M16 41 L16 22 C16 18 18 16 20 16 L20 8 C20 5.5 23.5 5.5 23.5 8 L23.5 15 L24 6 C24 3.5 27.5 3.5 27.5 6 L27.5 15 L28 8 C28 5.5 31.5 5.5 31.5 8 L31.5 18 L33.5 14 C35 11.5 38.5 13 37 16 L32 28 L32 41 Z"
          :fill="i.matiere"
        />
        <rect x="15" y="33" width="18" height="8" rx="1.5" :fill="i.accent" />
      </g>
      <g v-else-if="i.forme === 'jambes'">
        <path
          d="M13 7 L35 7 L35 14 L31 43 L25 43 L24 19 L23 43 L17 43 L13 14 Z"
          :fill="i.matiere"
        />
        <rect x="13" y="7" width="22" height="5" :fill="i.accent" />
      </g>
      <g v-else-if="i.forme === 'pieds'">
        <path d="M15 5 L28 5 L28 29 L40 33 C43 34.5 43 41 40 41 L15 41 Z" :fill="i.matiere" />
        <rect x="14" y="5" width="15" height="5" :fill="i.accent" />
        <path d="M15 37 L41 37" :stroke="TRAIT" />
      </g>
      <g v-else-if="i.forme === 'potion'">
        <rect x="18.5" y="3" width="11" height="5" rx="1.5" fill="#8a5a33" />
        <path
          d="M20 8 L28 8 L28 15 C35 17.5 38 22 38 29 C38 37 32 43 24 43 C16 43 10 37 10 29 C10 22 13 17.5 20 15 Z"
          fill="#d8e6ee"
          fill-opacity="0.25"
        />
        <path
          d="M11.5 28 C16 25 32 31 36.5 28 C37 36 31.5 41.5 24 41.5 C16.5 41.5 11 36 11.5 28 Z"
          :fill="i.liquide"
          stroke="none"
        />
        <circle cx="18" cy="22" r="2.2" fill="#fff" stroke="none" opacity="0.55" />
      </g>
      <g v-else-if="i.forme === 'parchemin'">
        <rect x="11" y="9" width="26" height="30" fill="#e6d8b6" />
        <rect x="8" y="6" width="32" height="6" rx="3" fill="#cdbb92" />
        <rect x="8" y="36" width="32" height="6" rx="3" fill="#cdbb92" />
        <path d="M15 18 L33 18 M15 23 L30 23 M15 28 L32 28" stroke="#8c7a58" stroke-width="1.4" />
        <circle cx="31" cy="33" r="4.5" :fill="i.matiere" />
      </g>
      <g v-else-if="i.forme === 'poudre'">
        <path d="M6 41 Q24 15 42 41 Z" :fill="i.matiere" />
        <path d="M15 14 L31 22" stroke-width="4" :stroke="i.matiere" />
        <circle cx="14" cy="13" r="3" :fill="i.matiere" />
        <circle cx="32" cy="23" r="3" :fill="i.matiere" />
      </g>
      <g v-else-if="i.forme === 'cuir'">
        <path
          d="M11 8 L19 11 L24 7 L29 11 L37 8 L40 20 L37 38 L28 36 L24 41 L20 36 L11 38 L8 20 Z"
          :fill="i.matiere"
        />
        <path d="M14 15 C20 19 28 19 34 15" fill="none" stroke="#5a3a1c" />
      </g>
      <g v-else-if="i.forme === 'encre'">
        <path d="M14 22 L34 22 L36 41 L12 41 Z" fill="#2b2622" />
        <rect x="18" y="16" width="12" height="6" fill="#3a332e" />
        <path d="M24 3 C28 9 30 12 30 14 A6 6 0 0 1 18 14 C18 12 20 9 24 3 Z" :fill="i.matiere" />
        <path d="M14 30 L34 30" :stroke="i.matiere" stroke-width="3" />
      </g>
      <g v-else-if="i.forme === 'etoffe'">
        <path d="M8 12 C16 8 32 16 40 10 L40 36 C32 42 16 34 8 38 Z" :fill="i.matiere" />
        <path
          d="M17 18 L21 26 L17 30 M27 17 L31 22 L27 29"
          fill="none"
          stroke="#fff"
          stroke-opacity="0.7"
        />
      </g>
    </g>
    <g v-if="i.inconnu">
      <circle cx="24" cy="24" r="10" fill="#0b0908" fill-opacity="0.78" :stroke="i.cadre" />
      <text x="24" y="30.5" text-anchor="middle" font-size="18" font-weight="700" fill="#f3eee6">
        ?
      </text>
    </g>
    <rect
      x="1"
      y="1"
      width="46"
      height="46"
      rx="7"
      fill="none"
      :stroke="i.cadre"
      :stroke-width="i.inconnu ? 1.5 : 2"
      :stroke-dasharray="i.inconnu ? '4 3' : undefined"
    />
    <text
      v-if="i.enchant"
      x="5"
      y="13"
      font-size="10"
      font-weight="700"
      fill="#fff"
      stroke="#000"
      stroke-width="0.6"
    >
      +{{ i.enchant }}
    </text>
    <g v-if="i.quantite > 1">
      <rect x="29" y="33" width="16" height="12" rx="3" fill="#0b0908" fill-opacity="0.85" />
      <text x="37" y="42.5" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">
        {{ i.quantite }}
      </text>
    </g>
  </svg>
</template>
