import { createRouter, createWebHistory } from 'vue-router'
import Home from './views/Home.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: Home },
    { path: '/reviews', name: 'reviews', component: () => import('./views/Reviews.vue') }
  ],
  scrollBehavior(to) {
    // sections size themselves on mount, so give the layout a moment before jumping to an anchor
    if (to.hash) return new Promise((resolve) => setTimeout(() => resolve({ el: to.hash }), 300))
    return { top: 0 }
  }
})
