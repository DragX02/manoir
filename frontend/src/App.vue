<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute } from 'vue-router'

import PiedDePageLegal from '@/components/legal/PiedDePageLegal.vue'

const route = useRoute()
const afficherPied = computed(() => route.name !== 'accueil')
</script>

<template>
  <RouterView />
  <PiedDePageLegal v-if="afficherPied" />
</template>
