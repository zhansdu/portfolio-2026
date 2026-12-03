<template>
  <div class="crack-field" aria-hidden="true">
    <HexCrack v-for="c in cracks" :key="c.seed" v-bind="c" />
  </div>
</template>

<script setup lang="ts">
import HexCrack from './HexCrack.vue'

/**
 * Drops a random number of cracks (min..max) at random places inside the parent.
 * Every page load is different. The parent needs `position: relative` (or absolute/sticky).
 */
const props = withDefaults(defineProps<{ min?: number; max?: number; big?: boolean }>(), { min: 0, max: 2, big: false })

const small = typeof window !== 'undefined' && window.innerWidth < 640
const count = props.min + Math.floor(Math.random() * (props.max - props.min + 1))
const cracks = Array.from({ length: count }, () => {
  const k = (props.big ? 1.4 : 1) * (small ? 0.6 : 1)
  return {
    x: 8 + Math.random() * 84,
    y: 12 + Math.random() * 76,
    w: Math.round((260 + Math.random() * 260) * k),
    h: Math.round((120 + Math.random() * 110) * k),
    angle: Math.round((Math.random() - 0.5) * 80),
    seed: Math.floor(Math.random() * 100000)
  }
})
</script>

<style scoped>
.crack-field {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}
</style>
