<template>
  <div class="stars" role="radiogroup" :aria-label="label" @pointerleave="hover = 0">
    <button
      v-for="n in count"
      :key="n"
      type="button"
      role="radio"
      class="star"
      :class="{ on: n <= (hover || modelValue) }"
      :aria-checked="n === modelValue"
      :aria-label="t('rate.star', { n }, n)"
      :disabled="readonly"
      @pointerenter="!readonly && (hover = n)"
      @click="emit('update:modelValue', n)"
    >
      <svg viewBox="0 0 576 512" aria-hidden="true">
        <path
          d="M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329 542.7 225.9c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z"
        />
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

withDefaults(defineProps<{ modelValue: number; readonly?: boolean; label?: string; count?: number }>(), {
  count: 10,
  readonly: false,
  label: 'Rating'
})
const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
const { t } = useI18n()
const hover = ref(0)
</script>

<style scoped>
.stars {
  display: inline-flex;
  gap: 0;
}
.star {
  background: none;
  border: 0;
  padding: 1px;
  line-height: 0;
  cursor: pointer;
  transition: transform 0.15s;
}
.star svg {
  width: 1.05em;
  height: 1.05em;
  fill: none;
  stroke: currentColor;
  stroke-width: 34;
  opacity: 0.45;
  transition: fill 0.15s, opacity 0.15s;
}
.star.on svg {
  fill: #f2b01e;
  stroke: #d39410;
  opacity: 1;
}
.star:not(:disabled):hover {
  transform: scale(1.15);
}
.star:disabled {
  cursor: default;
}
</style>
