<template>
  <nav class="nav-wrap">
    <div class="nav" :class="rounded ? 'rounded' : 'flat'">
      <RouterLink to="/" class="brand" @click="toTop">{{ t('nav.brand') }}</RouterLink>
      <div class="links">
        <RouterLink class="lined" to="/" @click="toTop">{{ t('nav.home') }}</RouterLink>
        <RouterLink class="lined" to="/reviews">{{ t('nav.reviews') }}</RouterLink>
        <RouterLink class="lined" :to="{ path: '/', hash: '#contact' }">{{ t('nav.contact') }}</RouterLink>
      </div>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

const { t } = useI18n()
const route = useRoute()
const rounded = ref(false)

function onScroll() {
  rounded.value = window.scrollY > 200
}
function toTop() {
  if (route.path === '/') window.scrollTo({ top: 0, behavior: 'smooth' })
}
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<style scoped>
.nav-wrap {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 1000;
  display: flex;
  justify-content: center;
  pointer-events: none;
}
.nav {
  pointer-events: auto;
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  color: var(--white);
  border: 1px solid transparent;
  transition: 0.8s;
}
.flat {
  padding: 1.5rem clamp(16px, 6vw, 96px);
}
.rounded {
  width: min(70%, 980px);
  margin-top: 10px;
  padding: 0.9rem 3rem;
  border-radius: 50px;
  border-color: var(--white);
  box-shadow: 0 0 1px 1px var(--purple);
  backdrop-filter: blur(8px);
  background-color: rgba(31, 1, 26, 0.6);
}
.brand {
  font-weight: 700;
  letter-spacing: 0.04em;
  text-decoration: none;
}
.links {
  display: flex;
  gap: clamp(1rem, 3vw, 3rem);
}
.lined {
  position: relative;
  text-decoration: none;
  font-size: 0.95rem;
}
.lined::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: -4px;
  width: 0;
  height: 1px;
  background: currentColor;
  transition: width 0.3s;
}
.lined:hover::after,
.lined.router-link-exact-active:not([href*='#'])::after {
  width: 100%;
}
@media (max-width: 640px) {
  .rounded {
    width: calc(100% - 20px);
    padding: 0.8rem 1.2rem;
  }
  .flat {
    padding: 1rem 16px;
  }
  .links {
    gap: 0.9rem;
  }
  .lined {
    font-size: 0.85rem;
  }
}
</style>
