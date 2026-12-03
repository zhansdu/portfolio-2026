<template>
  <!-- the custom vertical scrollbar from the 2024 design (components/scrollbar) -->
  <div ref="wrapper" class="scrollbar-wrapper" :class="{ light }" aria-hidden="true" @mousedown.prevent="startDrag">
    <div class="scrollbar">
      <div class="thumb" :style="{ top: thumbTop + 'px' }" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const wrapper = ref<HTMLElement>()
const thumbTop = ref(0)
/** over white / sky sections the purple thumb reads better */
const light = ref(false)
const THUMB = 20

function maxScroll() {
  return document.documentElement.scrollHeight - window.innerHeight
}

function update() {
  const track = wrapper.value!.clientHeight - THUMB
  const k = maxScroll() > 0 ? window.scrollY / maxScroll() : 0
  thumbTop.value = k * track
  const r = wrapper.value!.getBoundingClientRect()
  const under = document.elementsFromPoint(r.left - 30, r.top + thumbTop.value + THUMB / 2)
  light.value = under.some((el) => el.closest('.projects'))
}

function scrollFromEvent(e: MouseEvent) {
  const r = wrapper.value!.getBoundingClientRect()
  const k = Math.min(1, Math.max(0, (e.clientY - r.top - THUMB / 2) / (r.height - THUMB)))
  window.scrollTo(0, k * maxScroll())
}
function startDrag(e: MouseEvent) {
  scrollFromEvent(e)
  window.addEventListener('mousemove', scrollFromEvent)
  window.addEventListener('mouseup', stopDrag, { once: true })
}
function stopDrag() {
  window.removeEventListener('mousemove', scrollFromEvent)
}

onMounted(() => {
  update()
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', update)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', update)
  window.removeEventListener('resize', update)
  stopDrag()
})
</script>

<style scoped>
.scrollbar-wrapper {
  position: fixed;
  top: 80px;
  bottom: 80px;
  right: 40px;
  z-index: 900;
  width: 22px;
  display: flex;
  justify-content: center;
  cursor: pointer;
}
.scrollbar {
  position: relative;
  height: 100%;
  width: 3px;
  background-color: var(--darkwhite);
  border: 1px solid var(--purple);
}
.thumb {
  position: absolute;
  left: 50%;
  width: 20px;
  height: 20px;
  margin-left: -10px;
  border: 1px solid var(--darkwhite);
  border-radius: 50px;
  background-color: var(--darkpurple);
  transition: background-color 0.3s;
}
.light .thumb {
  background-color: var(--purple);
  border-color: var(--white);
  box-shadow: 0 0 0 2px rgba(31, 1, 26, 0.25);
}
@media (pointer: coarse), (max-width: 640px) {
  .scrollbar-wrapper {
    right: 6px;
    top: 90px;
    bottom: 90px;
    pointer-events: none;
  }
}
</style>
