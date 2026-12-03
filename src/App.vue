<template>
  <NavBar />
  <RouterView />
  <ScrollBar />
  <RateDrawer />
</template>

<script setup lang="ts">
import NavBar from '@/components/NavBar.vue'
import ScrollBar from '@/components/ScrollBar.vue'
import RateDrawer from '@/components/RateDrawer.vue'
</script>
