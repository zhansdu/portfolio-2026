<template>
  <main class="reviews padding">
    <CrackField :min="1" :max="3" />
    <h1>{{ t('reviews.title') }}</h1>

    <section v-if="loaded && list.length" class="summary">
      <strong>{{ average.toFixed(1) }}</strong>
      <div>
        <StarRating :model-value="Math.round(average)" readonly />
        <p>{{ t('reviews.average', { n: list.length }, list.length) }}</p>
      </div>
    </section>

    <section v-if="loaded && !list.length" class="empty">
      <p class="big">{{ t('reviews.empty') }}</p>
      <p>{{ t('reviews.emptySub') }}</p>
    </section>

    <ul v-if="list.length" class="list">
      <li v-for="r in list" :key="r.id" class="item">
        <div class="top">
          <strong>{{ r.name }}</strong>
          <StarRating :model-value="r.rating" readonly />
        </div>
        <p v-if="r.comment">{{ r.comment }}</p>
        <time :datetime="r.createdAt">{{ formatDate(r.createdAt) }}</time>
      </li>
    </ul>

    <p class="note">{{ t('reviews.localNote') }}</p>
  </main>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import StarRating from '@/components/StarRating.vue'
import CrackField from '@/components/CrackField.vue'
import { reviewService, type Review } from '@/services/reviews'

const { t, locale } = useI18n()
const list = ref<Review[]>([])
const loaded = ref(false)
const average = computed(() => (list.value.length ? list.value.reduce((s, r) => s + r.rating, 0) / list.value.length : 0))

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(locale.value, { year: 'numeric', month: 'short', day: 'numeric' })
}

onMounted(async () => {
  list.value = await reviewService.list()
  loaded.value = true
})
</script>

<style scoped>
.reviews {
  position: relative;
  min-height: 100vh;
  max-width: 900px;
  margin: 0 auto;
  padding-top: 130px;
  padding-bottom: 120px;
}
.reviews > *:not(.crack-field) {
  position: relative;
  z-index: 1;
}
h1 {
  font-size: clamp(2.4rem, 7vw, 4rem);
  font-weight: 800;
  margin: 0 0 2rem;
}
.summary {
  display: flex;
  align-items: center;
  gap: 1.4rem;
  margin-bottom: 2.4rem;
  color: var(--white);
}
.summary strong {
  font-size: 4rem;
  font-weight: 800;
  line-height: 1;
}
.summary p {
  margin: 0.3rem 0 0;
  color: var(--darkwhite);
}
.empty {
  padding: 3rem 2rem;
  border: 1px solid var(--white);
  border-image: linear-gradient(to right, var(--purple), var(--white)) 1;
  color: var(--darkwhite);
}
.empty .big {
  margin: 0 0 0.5rem;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--white);
}
.list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 14px;
}
.item {
  padding: 20px 26px;
  border-radius: 24px;
  background: var(--white);
  color: var(--purple);
  box-shadow: 0 0 3px 4px rgba(255, 255, 255, 0.08);
}
.top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.item p {
  margin: 0.6rem 0;
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
time {
  font-size: 0.8rem;
  color: #8a7a96;
}
.note {
  margin-top: 3rem;
  font-size: 0.85rem;
  color: var(--darkwhite);
  text-align: center;
}
</style>
