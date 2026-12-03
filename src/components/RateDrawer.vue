<template>
  <!-- the white "Hi! Rate me please" tab from the 2024 layout -->
  <div class="rate-wrapper">
    <div class="column">
    <div id="rate" class="rate" :class="state">
      <div class="head">
        <StarRating v-model="rating" @update:model-value="open" />
        <span class="hi">{{ done ? t('rate.thanks') : t('rate.hi') }}</span>
      </div>

      <form v-if="!done" class="form" @submit.prevent="submit">
        <label>
          {{ t('rate.comment') }}
          <textarea v-model="comment" rows="4" maxlength="500" :placeholder="t('rate.commentPlaceholder')" />
        </label>
        <div class="row">
          <input v-model="name" maxlength="40" :placeholder="t('rate.name')" :aria-label="t('rate.name')" autocomplete="name" />
          <button type="submit" :disabled="!rating || sending">{{ sending ? t('rate.sending') : t('rate.send') }}</button>
        </div>
        <p v-if="error" class="error">{{ t('rate.error') }}</p>
      </form>
      <RouterLink v-else class="all" to="/reviews" @click="state = 'hidden'">{{ t('rate.seeAll') }} →</RouterLink>
    </div>

    <!-- the green button never moves: it stays at the bottom of the screen, the panel slides next to it -->
    <button class="show-more" :class="state" type="button" :aria-label="t('rate.toggle')" :aria-expanded="state !== 'hidden'" @click="toggle">
      <span class="triangle" :class="{ down: state !== 'hidden' }" />
    </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import StarRating from './StarRating.vue'
import { reviewService } from '@/services/reviews'

const { t } = useI18n()
const route = useRoute()
/** hidden = just the little tab, peek = stars row, open = whole form */
const state = ref<'hidden' | 'peek' | 'open'>('peek')
const rating = ref(0)
const comment = ref('')
const name = ref('')
const sending = ref(false)
const done = ref(false)
const error = ref(false)
let hideTimer = 0
let footerIo: IntersectionObserver | undefined

function toggle() {
  state.value = state.value === 'hidden' ? 'peek' : 'hidden'
}
function open() {
  state.value = 'open'
}
async function submit() {
  if (!rating.value) return
  sending.value = true
  error.value = false
  try {
    await reviewService.submit({ rating: rating.value, name: name.value, comment: comment.value })
    done.value = true
    state.value = 'peek'
  } catch {
    error.value = true
  } finally {
    sending.value = false
  }
}

// pop up again when the visitor reaches the footer
function watchFooter() {
  footerIo?.disconnect()
  const footer = document.getElementById('contact')
  if (!footer) return
  footerIo = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && state.value === 'hidden') state.value = 'peek'
  }, { threshold: 0.4 })
  footerIo.observe(footer)
}

onMounted(() => {
  // show it for a few seconds, then tuck it away (same as before)
  hideTimer = window.setTimeout(() => state.value === 'peek' && (state.value = 'hidden'), 3500)
  setTimeout(watchFooter, 500)
})
watch(() => route.path, () => setTimeout(watchFooter, 500))
onBeforeUnmount(() => {
  clearTimeout(hideTimer)
  footerIo?.disconnect()
})
</script>

<style scoped>
.rate-wrapper {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  z-index: 950;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.column {
  position: relative;
  width: 50%;
  min-width: min(500px, calc(100% - 16px));
}
.rate {
  position: relative;
  pointer-events: auto;
  padding: 13px 50px 60px;
  color: var(--purple);
  background-color: var(--white);
  border: 1px solid var(--purple);
  border-bottom: 0;
  border-radius: 50px 50px 0 0;
  box-shadow: 0 0 3px 5px var(--purple);
  transition: transform 0.6s cubic-bezier(0.3, 0.9, 0.3, 1);
}
/* how much of the white panel sticks out */
.rate.hidden {
  transform: translateY(calc(100% - 10px));
}
.rate.peek {
  transform: translateY(calc(100% - 50px));
}
.rate.open {
  transform: none;
}
.head {
  display: flex;
  align-items: center;
  gap: 3rem;
  min-height: 24px;
  padding-right: 90px;
}
.hi {
  font-weight: 600;
}
.form {
  margin-top: 1rem;
  display: grid;
  gap: 10px;
}
label {
  display: grid;
  gap: 6px;
  font-size: 0.95rem;
}
textarea,
input {
  font: inherit;
  color: var(--purple);
  border: 1px solid #cfc6cf;
  border-radius: 12px;
  padding: 10px 12px;
  resize: vertical;
  background: #fbf9fb;
}
textarea:focus,
input:focus {
  outline: none;
  border-color: var(--purple);
}
.row {
  display: flex;
  gap: 10px;
}
.row input {
  flex: 1;
  min-width: 0;
}
.row button {
  padding: 10px 26px;
  border-radius: 50px;
  border: 0;
  background: var(--purple);
  color: var(--white);
  font-weight: 700;
  cursor: pointer;
}
.row button:disabled {
  opacity: 0.4;
  cursor: default;
}
.error {
  margin: 0;
  color: #b3202a;
}
.all {
  display: inline-block;
  margin-top: 0.8rem;
  font-weight: 600;
}
.show-more {
  /*
   * Like the 2024 .showMore: the right end of the bar. While the bar is up it is just part of it
   * (a green triangle inside the white bar). When the bar slides down, this end stays up as a tab.
   */
  position: absolute;
  right: 0;
  bottom: 0;
  z-index: 1;
  width: 100px;
  height: 50px;
  pointer-events: auto;
  background: var(--white);
  border: 1px solid var(--purple);
  border-bottom: 0;
  border-radius: 50px 50px 0 0;
  box-shadow: 0 0 3px 5px var(--purple);
  clip-path: inset(-20px -20px 0 -20px);
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: border-radius 0.4s, box-shadow 0.4s, border-color 0.4s, background-color 0.4s;
}
/* bar is up: the tab melts into the bar's rounded right end */
.show-more.peek {
  border-radius: 0 50px 0 0;
  border-left-color: transparent;
  clip-path: inset(-20px -20px 0 0);
}
/* form is open: only the triangle stays, sitting in the panel's bottom-right corner */
.show-more.open {
  border-color: transparent;
  box-shadow: none;
  background-color: transparent;
}
.triangle {
  width: 20px;
  height: 8px;
  background-color: green;
  clip-path: polygon(50% 0%, 0% 100%, 100% 100%);
  transition: transform 0.3s;
}
.triangle.down {
  transform: rotate(180deg);
}
@media (max-width: 640px) {
  .rate {
    padding: 13px 18px 60px;
  }
  .show-more {
    width: 70px;
  }
  .head {
    padding-right: 70px;
  }
  .head {
    gap: 0.6rem;
    font-size: 0.9rem;
  }
  .hi {
    display: none;
  }
}
</style>
