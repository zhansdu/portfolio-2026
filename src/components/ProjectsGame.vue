<template>
  <section id="projects" ref="root" class="projects" :style="{ height: sectionH + 'px' }" aria-labelledby="projects-title">
    <div class="sticky">
      <canvas ref="bgCanvas" class="layer" :style="canvasStyle" aria-hidden="true" />

      <div ref="intro" class="intro" :class="{ gone: looping }">
        <h2 id="projects-title">{{ t('projects.title') }}</h2>
        <p>{{ t('projects.subtitle') }}</p>
      </div>

      <article
        v-for="(p, i) in projects"
        :key="p.id"
        ref="clouds"
        class="cloud"
        :class="{ near: nearIndex === i }"
        :style="{ top: i % 2 ? '19vh' : '12vh' }"
      >
        <div class="puff p1 px" />
        <div class="puff p2 px" />
        <div class="cloud-body px">
          <p class="years">{{ p.years }}</p>
          <h3>{{ t(`projects.items.${p.id}.title`) }}</h3>
          <p class="role">{{ t(`projects.items.${p.id}.role`) }}</p>
          <p class="summary">{{ t(`projects.items.${p.id}.summary`) }}</p>
          <p class="impact">{{ t(`projects.items.${p.id}.impact`) }}</p>
          <p class="stack">{{ p.stack.join(' · ') }}</p>
        </div>
      </article>

      <div ref="outro" class="intro outro" :class="{ gone: looping }">
        <h2>{{ t('projects.end') }}</h2>
        <p>{{ t('projects.endSub') }}</p>
      </div>

      <canvas ref="fgCanvas" class="layer" :style="canvasStyle" aria-hidden="true" />

      <div class="hud box" :class="{ show: status !== 'idle' }" aria-live="polite">
        {{ t('projects.score') }} <strong>{{ score }}</strong>
        <span class="best">{{ t('projects.best') }} {{ best }}</span>
      </div>

      <div class="hints box" :class="{ hide: status !== 'idle' }">
        <p class="blink">{{ t('projects.start') }}</p>
        <p>{{ t('projects.keys') }}</p>
      </div>
      <p class="playing-hint" :class="{ show: status === 'playing' }">{{ t('projects.esc') }}</p>

      <div v-if="status === 'dead'" class="dead">
        <div class="dead-card box">
          <h2>{{ t('projects.died') }}</h2>
          <p>{{ t('projects.diedSub') }}</p>
          <p class="final">{{ t('projects.score') }} {{ score }} · {{ t('projects.best') }} {{ best }}</p>
          <button class="restart" @click="restart">{{ t('projects.restart') }}</button>
          <p class="or">{{ t('projects.orScroll') }}</p>
        </div>
      </div>

      <div v-if="touch" class="touch" @contextmenu.prevent>
        <div class="pad">
          <button
            v-for="b in touchButtons"
            :key="b.key"
            :aria-label="b.key"
            @pointerdown.prevent="press(b.key, true)"
            @pointerup="press(b.key, false)"
            @pointerleave="press(b.key, false)"
            @pointercancel="press(b.key, false)"
          >
            {{ b.label }}
          </button>
        </div>
        <button class="slash-btn" aria-label="slash" @pointerdown.prevent="press('slash', true)" @pointerup="press('slash', false)" @pointerleave="press('slash', false)" @pointercancel="press('slash', false)">⚔</button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { projects } from '@/data/projects'
import { SamuraiGame, type GameInput, type GameStatus } from '@/game/SamuraiGame'
import { Scenery } from '@/game/scenery'
import { pixelate } from '@/game/pixel'

const { t } = useI18n()

const root = ref<HTMLElement>()
const intro = ref<HTMLElement>()
const outro = ref<HTMLElement>()
const clouds = ref<HTMLElement[]>([])
const bgCanvas = ref<HTMLCanvasElement>()
const fgCanvas = ref<HTMLCanvasElement>()

const sectionH = ref(3000)
const nearIndex = ref(-1)
const looping = ref(false)
const canvasStyle = ref({})

const status = ref<GameStatus>('idle')
const score = ref(0)
const best = ref(readBest())
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

const touchButtons = [
  { key: 'left', label: '←' },
  { key: 'up', label: '↑' },
  { key: 'down', label: '↓' },
  { key: 'right', label: '→' }
] as const

const input: GameInput = { left: false, right: false, up: false, down: false, slash: false }
const RUN_SPEED = 900 // samurai units per second

function readBest() {
  try {
    return Number(localStorage.getItem('zz.samurai.best')) || 0
  } catch {
    return 0
  }
}
function writeBest(v: number) {
  try {
    localStorage.setItem('zz.samurai.best', String(v))
  } catch {
    /* private mode, whatever */
  }
}

const game = new SamuraiGame({
  onScore: (s) => {
    score.value = s
    if (s > best.value) {
      best.value = s
      writeBest(s)
    }
  },
  onStatus: (s) => {
    status.value = s
    if (s !== 'playing') releaseAll()
  }
})
const scenery = new Scenery()

/* ---------- layout ---------- */
let vw = 0
let vh = 0
let PX = 4 // size of one game pixel on screen
let W = 0 // game resolution
let H = 0
let groundY = 0
let scale = 0.25
let spacing = 600
let introX = 0
let endX = 0
let stationX: number[] = []
let maxCam = 0
let loopLen = 0

function layout() {
  vw = document.documentElement.clientWidth
  vh = window.innerHeight
  PX = Math.max(2, Math.round(vh / 210))
  W = Math.ceil(vw / PX)
  H = Math.ceil(vh / PX)
  groundY = Math.round(H * 0.8)
  scale = (H * 0.13) / 112
  for (const c of [bgCanvas.value!, fgCanvas.value!]) {
    c.width = W
    c.height = H
  }
  canvasStyle.value = { width: W * PX + 'px', height: H * PX + 'px' }
  spacing = Math.max(vw * 0.75, 560)
  introX = vw * 0.5
  stationX = projects.map((_, i) => vw * 1.15 + i * spacing)
  endX = stationX[stationX.length - 1] + spacing
  maxCam = endX + vw * 0.5 - vw
  loopLen = projects.length * spacing
  sectionH.value = Math.round(maxCam + vh)
  scenery.layout(W, H, groundY, bgCanvas.value!.getContext('2d', { willReadFrequently: true })!)
}

/* ---------- loop ---------- */
let raf = 0
let last = 0
let prevCam = -1
let lastScrollCam = -1
let wasActive = false
/** extra camera offset while playing: the world becomes endless and the page doesn't scroll */
let offset = 0

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000 || 0)
  last = now
  const rect = root.value!.getBoundingClientRect()
  if (rect.bottom < -50 || rect.top > vh + 50) {
    prevCam = -1
    lastScrollCam = -1
    return
  }
  const active = rect.top <= 1 && rect.bottom >= vh - 1
  const scrollCam = Math.min(maxCam, Math.max(0, -rect.top))

  // scrolling while in game mode = leaving game mode (that's how you get to the end)
  if (lastScrollCam >= 0 && Math.abs(scrollCam - lastScrollCam) > 2 && status.value !== 'idle') exitGame()
  lastScrollCam = scrollCam

  if (status.value === 'playing' && active && input.left !== input.right) {
    const want = (input.right ? 1 : -1) * RUN_SPEED * scale * dt
    offset += game.tryMove(want) * PX
  } else if (status.value === 'idle' && offset !== 0) {
    // glide back to where the page scroll says we are
    offset += -offset * Math.min(1, dt * 5)
    if (Math.abs(offset) < 1) offset = 0
  }
  looping.value = status.value !== 'idle' || offset !== 0
  const cam = scrollCam + offset

  if (prevCam < 0) prevCam = cam
  const camDelta = cam - prevCam
  prevCam = cam
  if (active !== wasActive) {
    wasActive = active
    if (!active) releaseAll()
  }

  const fctx = { camera: cam / PX, camDelta: camDelta / PX, vw: W, vh: H, groundY, scale, active }
  game.update(dt, fctx, input)

  // DOM layer: clouds (they loop around while playing), intro, outro
  const margin = spacing * 0.6
  let near = -1
  clouds.value.forEach((el, i) => {
    let x = stationX[i] - cam
    if (looping.value) x = ((((x + margin) % loopLen) + loopLen) % loopLen) - margin
    el.style.transform = `translate3d(${x}px,0,0) translateX(-50%)`
    if (Math.abs(x - vw / 2) < Math.max(200, vw * 0.22)) near = i
  })
  if (near !== nearIndex.value) nearIndex.value = near
  intro.value!.style.transform = `translate3d(${introX - cam}px,0,0) translateX(-50%)`
  outro.value!.style.transform = `translate3d(${endX - cam}px,0,0) translateX(-50%)`

  const time = now / 1000
  const bg = bgCanvas.value!.getContext('2d', { willReadFrequently: true })!
  scenery.drawBack(bg, cam / PX, time)
  pixelate(bg, W, H, 26)
  const fg = fgCanvas.value!.getContext('2d', { willReadFrequently: true })!
  fg.clearRect(0, 0, W, H)
  game.draw(fg, fctx)
  scenery.drawFront(fg, cam / PX, time, dt)
  pixelate(fg, W, H, 0)
}

/* ---------- input ---------- */
function isTyping(e: KeyboardEvent) {
  const tg = e.target as HTMLElement | null
  return !!tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)
}
function keyFor(e: KeyboardEvent): keyof GameInput | null {
  switch (e.key) {
    case 'ArrowLeft':
      return 'left'
    case 'ArrowRight':
      return 'right'
    case 'ArrowUp':
      return 'up'
    case 'ArrowDown':
      return 'down'
    case 'Control':
    case ' ':
    case 'x':
    case 'X':
      return 'slash'
  }
  return null
}
function isActive() {
  const r = root.value?.getBoundingClientRect()
  return !!r && r.top <= 1 && r.bottom >= window.innerHeight - 1
}

function onKeyDown(e: KeyboardEvent) {
  if (isTyping(e) || e.metaKey || e.altKey || !isActive()) return
  if (status.value === 'dead') {
    if (e.key === 'Enter') {
      e.preventDefault()
      restart()
    }
    return
  }
  if (e.key === 'Escape') {
    if (status.value === 'playing') exitGame()
    return
  }
  const k = keyFor(e)
  if (status.value === 'idle') {
    // any letter (or a game key) wakes the spiders up; ↓ still scrolls the page until then
    const letter = /^[a-z]$/i.test(e.key) && !e.ctrlKey
    if (!letter && (!k || k === 'down')) return
    game.start()
  }
  if (!k || status.value !== 'playing') return
  if (e.key !== 'Control') e.preventDefault()
  input[k] = true
}
function onKeyUp(e: KeyboardEvent) {
  const k = keyFor(e)
  if (k) input[k] = false
}
function releaseAll() {
  input.left = input.right = input.up = input.down = input.slash = false
}
function press(k: keyof GameInput, down: boolean) {
  if (down && status.value === 'idle') game.start()
  if (down && status.value === 'dead') return
  input[k] = down
}
function restart() {
  releaseAll()
  game.start()
}
function exitGame() {
  game.stop()
  // pick the copy of the looping world closest to the real one, then glide back
  if (loopLen) {
    offset = ((offset % loopLen) + loopLen) % loopLen
    if (offset > loopLen / 2) offset -= loopLen
  }
}

let resizeTimer = 0
function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(layout, 120)
}

onMounted(async () => {
  await document.fonts?.ready
  layout()
  last = performance.now()
  raf = requestAnimationFrame(frame)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', releaseAll)
  window.addEventListener('resize', onResize)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  window.removeEventListener('blur', releaseAll)
  window.removeEventListener('resize', onResize)
})
</script>

<style scoped>
.projects {
  position: relative;
  background: #0099db;
  --ink: #181425;
  --pixel: 'Press Start 2P', monospace;
  --vt: 'VT323', monospace;
}
.sticky {
  position: sticky;
  top: 0;
  height: 100vh;
  overflow: hidden;
}
.layer {
  position: absolute;
  top: 0;
  left: 0;
  display: block;
  pointer-events: none;
  image-rendering: pixelated;
}

/* pixel-cornered box, like an old console dialog */
.box {
  background: var(--ink);
  color: #fff;
  box-shadow:
    0 -4px 0 0 #fff,
    0 4px 0 0 #fff,
    -4px 0 0 0 #fff,
    4px 0 0 0 #fff,
    0 0 0 4px var(--ink),
    0 8px 0 0 rgba(0, 0, 0, 0.25);
}

.intro {
  position: absolute;
  top: 22vh;
  left: 0;
  width: min(760px, 90vw);
  text-align: center;
  color: #fff;
  transition: opacity 0.4s;
}
.intro.gone {
  opacity: 0;
}
.intro h2 {
  margin: 0 0 1rem;
  font-family: var(--pixel);
  font-weight: 400;
  font-size: clamp(1.1rem, 3.2vw, 2.2rem);
  line-height: 1.4;
  text-shadow: 4px 4px 0 var(--ink);
}
.intro p {
  margin: 0;
  font-family: var(--vt);
  font-size: clamp(1.3rem, 2.4vw, 1.7rem);
  text-shadow: 2px 2px 0 var(--ink);
}

/* ---- pixel clouds ---- */
.cloud {
  position: absolute;
  left: 0;
  width: min(400px, 84vw);
  filter: drop-shadow(4px 0 0 #3a4466) drop-shadow(-4px 0 0 #3a4466) drop-shadow(0 4px 0 #3a4466) drop-shadow(0 -4px 0 #3a4466);
  will-change: transform;
}
.px {
  background: #fff;
  clip-path: polygon(
    16px 0, calc(100% - 16px) 0, calc(100% - 16px) 8px, calc(100% - 8px) 8px, calc(100% - 8px) 16px, 100% 16px,
    100% calc(100% - 16px), calc(100% - 8px) calc(100% - 16px), calc(100% - 8px) calc(100% - 8px), calc(100% - 16px) calc(100% - 8px), calc(100% - 16px) 100%,
    16px 100%, 16px calc(100% - 8px), 8px calc(100% - 8px), 8px calc(100% - 16px), 0 calc(100% - 16px),
    0 16px, 8px 16px, 8px 8px, 16px 8px
  );
}
.puff {
  position: absolute;
}
.p1 {
  width: 44%;
  height: 64px;
  top: -40px;
  left: 12%;
}
.p2 {
  width: 32%;
  height: 52px;
  top: -28px;
  right: 14%;
}
.cloud-body {
  position: relative;
  padding: 22px 26px 26px;
  color: var(--ink);
  box-shadow: inset 0 -8px 0 #c0cbdc;
}
.cloud.near .cloud-body,
.cloud.near .puff {
  background: #fff;
}
.cloud:not(.near) {
  opacity: 0.92;
}
.years {
  margin: 0;
  font-family: var(--vt);
  font-size: 1.15rem;
  color: #5a6988;
}
.cloud h3 {
  margin: 0.3rem 0 0.4rem;
  font-family: var(--pixel);
  font-weight: 400;
  font-size: clamp(0.72rem, 1.3vw, 0.9rem);
  line-height: 1.5;
  color: #a22633;
  word-break: break-word;
}
.role,
.summary,
.impact,
.stack {
  font-family: var(--vt);
  margin: 0;
}
.role {
  font-size: 1.2rem;
  color: #68386c;
  margin-bottom: 0.4rem;
}
.summary {
  font-size: clamp(1.1rem, 2.1vh, 1.3rem);
  line-height: 1.1;
  margin-bottom: 0.3rem;
}
.impact {
  font-size: 1.15rem;
  color: #3e8948;
  margin-bottom: 0.3rem;
}
.stack {
  font-size: 1.05rem;
  color: #8b9bb4;
}

/* ---- HUD + hints ---- */
.hud {
  position: absolute;
  top: 92px;
  left: 50%;
  transform: translate(-50%, -10px);
  padding: 10px 16px;
  font-family: var(--pixel);
  font-size: 0.7rem;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.3s, transform 0.3s;
}
.hud.show {
  opacity: 1;
  transform: translate(-50%, 0);
}
.hud strong {
  color: #fee761;
  font-weight: 400;
}
.best {
  margin-left: 14px;
  color: #8b9bb4;
}
.hints {
  position: absolute;
  left: 50%;
  bottom: 4vh;
  transform: translateX(-50%);
  width: min(640px, calc(100% - 40px));
  padding: 12px 16px;
  text-align: center;
  transition: opacity 0.4s;
  pointer-events: none;
}
.hints p {
  margin: 0.2rem 0;
  font-family: var(--vt);
  font-size: 1.3rem;
}
.hints .blink {
  font-family: var(--pixel);
  font-size: 0.7rem;
  color: #fee761;
  animation: blink 1s steps(1) infinite;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
.hints.hide {
  opacity: 0;
}
.playing-hint {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  top: 140px;
  white-space: nowrap;
  margin: 0;
  font-family: var(--vt);
  font-size: 1.2rem;
  color: #fff;
  text-shadow: 2px 2px 0 var(--ink);
  opacity: 0;
  transition: opacity 0.3s;
}
.playing-hint.show {
  opacity: 1;
}

.dead {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(162, 38, 51, 0.25);
}
.dead-card {
  text-align: center;
  padding: 1.6rem 2rem;
  max-width: 460px;
}
.dead-card h2 {
  margin: 0 0 1rem;
  font-family: var(--pixel);
  font-weight: 400;
  font-size: clamp(1.4rem, 4vw, 2rem);
  color: #e43b44;
}
.dead-card p {
  margin: 0.3rem 0;
  font-family: var(--vt);
  font-size: 1.3rem;
}
.final {
  color: #fee761;
}
.restart {
  margin: 1rem 0 0.4rem;
  padding: 10px 18px;
  border: 0;
  background: #e43b44;
  color: #fff;
  font-family: var(--pixel);
  font-size: 0.75rem;
  cursor: pointer;
  box-shadow: inset -4px -4px 0 #a22633;
}
.restart:hover {
  background: #ff0044;
}
.or {
  color: #8b9bb4;
}
.touch {
  position: absolute;
  bottom: 24px;
  left: 12px;
  right: 12px;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
.touch button {
  width: 52px;
  height: 52px;
  border: 0;
  background: rgba(24, 20, 37, 0.7);
  color: #fff;
  font-size: 1.3rem;
  box-shadow: inset -3px -3px 0 rgba(0, 0, 0, 0.4);
}
.pad {
  display: flex;
  gap: 8px;
}
.touch .slash-btn {
  width: 72px;
  height: 72px;
  font-size: 1.8rem;
  background: rgba(228, 59, 68, 0.85);
}
@media (pointer: coarse) {
  .hints {
    bottom: 110px;
  }
}
</style>
