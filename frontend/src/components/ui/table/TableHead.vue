<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from 'cn'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    scope?: 'col' | 'row'
  }>(),
  { class: undefined, scope: 'col' },
)
</script>

<template>
  <th
    data-slot="table-head"
    :scope="props.scope"
    :class="cn('p-2 text-left align-middle font-medium whitespace-nowrap', props.class)"
  >
    <slot />
  </th>
</template>
