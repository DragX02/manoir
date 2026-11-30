<script setup lang="ts">
import { useRouter } from 'vue-router'

import IntroCinematique from '@/components/intro/IntroCinematique.vue'

const router = useRouter()

function terminer() {
  router.push({ name: 'nouvelle-partie' })
}
</script>

<template>
  <IntroCinematique @fin="terminer" />
</template>
