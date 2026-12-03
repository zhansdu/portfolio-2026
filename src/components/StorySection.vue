<template>
  <section id="about" ref="root" class="story" :style="{ height: `${(TRAVEL + 1) * 100}vh` }">
    <div ref="sticky" class="sticky">
      <!-- 1. THIS website: stays on the screen -->
      <div class="first-part padding">
        <CrackField :min="2" :max="4" />
        <h2>{{ t('about.title') }}</h2>
        <div class="lines">
          <div class="appear appear-left" :class="{ shown: step >= 1 }">{{ t('about.l1') }}</div>
          <div class="appear appear-right" :class="{ shown: step >= 2 }">{{ t('about.l2') }}</div>
          <div class="appear appear-bottom" :class="{ shown: step >= 3 }">{{ t('about.l3') }}</div>
        </div>
      </div>

      <!-- 2. WHAT DA HAIL drops over it like a curtain, then stays fixed -->
      <div class="second-part" :style="{ height: curtain + 'px' }">
        <div class="second-inner">
          <CrackField :min="1" :max="3" />
          <p class="but">{{ t('about.but') }}</p>
          <h2>{{ t('about.hail') }}</h2>
          <p class="keep">{{ t('about.keep') }}</p>
          <img src="/steven-he.gif" alt="Steven He shocked gif" width="320" />
        </div>
      </div>
      <div class="second-part-after" :style="{ transform: `translateY(${curtain}px)`, opacity: curtain > 2 && curtain < vh - 2 ? 1 : 0 }" />

      <!-- 3. the letters screen comes on top of it -->
      <div ref="layer" class="letters-layer">
        <div ref="stage" class="stage" :aria-label="t('question.sentence')">
          <div class="sentence" aria-hidden="true">
            <span v-for="(word, wi) in words" :key="wi" class="word">
              <span v-for="(ch, ci) in word" :key="ci" class="letter" :data-keep="isKept(wi, ci) || null">{{ ch }}</span>
            </span>
          </div>
          <span ref="dot" class="letter dot" aria-hidden="true">.</span>
        </div>

        <div ref="answer" class="answer">
          <div class="drop"><h2 class="engineer">{{ t('question.engineer') }}</h2></div>
          <div class="compare">
            <div class="drop">
              <div class="side fe">
                <span class="label">{{ t('question.frontendLabel') }}</span>
                <p>{{ t('question.frontend') }}</p>
              </div>
            </div>
            <div class="drop">
              <div class="side se">
                <span class="label">{{ t('question.engineerLabel') }}</span>
                <p>{{ t('question.engineerText') }}</p>
              </div>
            </div>
          </div>
          <ul class="tags">
            <li v-for="tag in tags" :key="tag" class="drop">{{ tag }}</li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CrackField from './CrackField.vue'

const { t } = useI18n()
const root = ref<HTMLElement>()
const stage = ref<HTMLElement>()
const layer = ref<HTMLElement>()
const answer = ref<HTMLElement>()
const dot = ref<HTMLElement>()
const step = ref(0)
const curtain = ref(0)
const vh = ref(800)

/** screens of scrolling while the section is pinned */
const TRAVEL = 7.6

const tags = ['Vue', 'Nuxt', 'NestJS', 'Oracle']
const words = t('question.sentence').split(' ')
const KEEP_N = { w: words.indexOf('FRONTEND'), c: 3 }
const KEEP_O = { w: words.indexOf('DEVELOPER'), c: 5 }
function isKept(wi: number, ci: number) {
  return (wi === KEEP_N.w && ci === KEEP_N.c) || (wi === KEEP_O.w && ci === KEEP_O.c)
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const easeOut = (v: number) => 1 - Math.pow(1 - clamp(v), 3)
const easeIn = (v: number) => Math.pow(clamp(v), 2.2)
const easeIO = (v: number) => {
  const x = clamp(v)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

interface Letter {
  el: HTMLElement
  cx: number
  cy: number
  w: number
  appearAt: number
  // where it pops up out of nowhere (relative to its place in the sentence)
  sx: number
  sy: number
  rot: number
  scale: number
  stagger: number
  fallY: number
  fallRot: number
  kept: 'N' | 'O' | null
  dropAt: number
  dropRot: number
}
interface Dropper {
  el: HTMLElement
  at: number
  rot: number
  dx: number
}
let letters: Letter[] = []
let droppers: Dropper[] = []
let dotDrop = { at: 0, rot: 0 }
let W = 0
let H = 0
let raf = 0
let lastKey = ''

const r = Math.random

function measure() {
  const st = stage.value!
  W = st.clientWidth
  H = st.clientHeight
  vh.value = window.innerHeight
  const els = Array.from(st.querySelectorAll<HTMLElement>('.sentence .letter'))
  letters = els.map((el) => {
    el.style.transform = 'none'
    const cx = el.offsetLeft + el.offsetWidth / 2
    const cy = el.offsetTop + el.offsetHeight / 2
    const kept = el.dataset.keep ? (el.textContent === 'N' ? 'N' : 'O') : null
    // a random spot anywhere on the screen
    const px = W * (0.06 + r() * 0.88)
    const py = H * (0.12 + r() * 0.76)
    return {
      el,
      cx,
      cy,
      w: el.offsetWidth,
      appearAt: r() * 0.16,
      sx: px - cx,
      sy: py - cy,
      rot: (r() - 0.5) * 70,
      scale: 1.3 + r() * 1.1,
      stagger: r() * 0.07,
      fallY: H * (0.7 + r() * 0.6),
      fallRot: (r() - 0.5) * 160,
      kept,
      dropAt: r() * 0.55,
      dropRot: (r() - 0.5) * 120
    } as Letter
  })
  droppers = Array.from(answer.value!.querySelectorAll<HTMLElement>('.drop')).map((el) => ({
    el,
    at: r() * 0.55,
    rot: (r() - 0.5) * 70,
    dx: (r() - 0.5) * 120
  }))
  dotDrop = { at: r() * 0.55, rot: (r() - 0.5) * 200 }
  lastKey = ''
}

function render() {
  raf = requestAnimationFrame(render)
  const rect = root.value!.getBoundingClientRect()
  const h = window.innerHeight
  if (rect.bottom < 0 || rect.top > h) return
  const u = -rect.top / h // screens scrolled since the section got pinned
  const key = `${u.toFixed(4)}:${W}`
  if (key === lastKey) return
  lastKey = key

  // 1. THIS website lines
  step.value = rect.top < h * 0.25 ? (u > 0.4 ? 3 : u > 0.18 ? 2 : 1) : 0
  // 2. curtain
  curtain.value = Math.round(easeIO((u - 0.75) / 1.0) * h)
  // 3. letters on top
  const p = clamp((u - 2.1) / 4.2)
  const drop = clamp((u - 6.5) / 0.9)
  layer.value!.style.setProperty('--dark', String(easeOut(p / 0.06)))
  layer.value!.style.visibility = p > 0 ? 'visible' : 'hidden'

  const n = letters.find((l) => l.kept === 'N')
  const o = letters.find((l) => l.kept === 'O')
  if (!n || !o) return
  const merge = easeIO((p - 0.56) / 0.14)
  const lift = easeIO((p - 0.76) / 0.08)
  const baseScale = Math.min(3, (W * 0.5) / (n.w + o.w))
  const S = 1 + (baseScale - 1) * merge - baseScale * 0.28 * lift
  const total = S * (n.w + o.w)
  const left = W / 2 - total / 2 - S * 0.15 * n.w
  const ty = H * (0.5 - 0.27 * lift)
  const targets = {
    N: { x: left + (S * n.w) / 2, y: ty },
    O: { x: left + S * n.w + (S * o.w) / 2, y: ty }
  }

  for (const L of letters) {
    const vis = clamp((p - L.appearAt) / 0.035) // pops in out of nowhere
    const a = 1 - easeIO((p - 0.22 - L.stagger) / 0.14) // 1 = still at its random spot
    let tx = L.sx * a
    let ty2 = L.sy * a
    let rot = L.rot * a
    let sc = 1 + (L.scale - 1) * a
    let op = vis
    if (L.kept) {
      const tg = targets[L.kept]
      tx += (tg.x - L.cx) * merge
      ty2 += (tg.y - L.cy) * merge
      sc = sc * (1 - merge) + S * merge
      const q = easeIn((drop - L.dropAt) / 0.45)
      ty2 += q * h * 1.3
      rot += q * L.dropRot
    } else {
      const f = easeIn((p - 0.46 - L.stagger) / 0.12)
      ty2 += L.fallY * f
      rot += L.fallRot * f
      op *= 1 - f
    }
    L.el.style.transform = `translate3d(${tx}px, ${ty2}px, 0) rotate(${rot}deg) scale(${sc})`
    L.el.style.opacity = String(op)
  }

  const d = dot.value!
  const dotIn = easeOut((p - 0.7) / 0.05)
  const dq = easeIn((drop - dotDrop.at) / 0.45)
  d.style.transform = `translate3d(${targets.O.x + (S * o.w) / 2}px, ${ty + dq * h * 1.3}px, 0) translate(-45%, -50%) rotate(${dq * dotDrop.rot}deg) scale(${S * (0.6 + 0.4 * dotIn)})`
  d.style.opacity = String(dotIn)

  const ans = answer.value!
  ans.style.setProperty('--in', String(easeOut((p - 0.8) / 0.06)))
  ans.style.setProperty('--fe', String(easeOut((p - 0.84) / 0.06)))
  ans.style.setProperty('--se', String(easeOut((p - 0.88) / 0.06)))
  ans.style.setProperty('--tags', String(easeOut((p - 0.92) / 0.06)))
  for (const dr of droppers) {
    const q = easeIn((drop - dr.at) / 0.45)
    dr.el.style.transform = q > 0 ? `translate(${q * dr.dx}px, ${q * h * 1.2}px) rotate(${q * dr.rot}deg)` : ''
  }
}

let resizeTimer = 0
function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(measure, 120)
}

onMounted(async () => {
  await document.fonts?.ready
  measure()
  raf = requestAnimationFrame(render)
  window.addEventListener('resize', onResize)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', onResize)
})
</script>

<style scoped>
.story {
  position: relative;
  background: var(--purple);
}
.sticky {
  position: sticky;
  top: 0;
  height: 100vh;
  overflow: hidden;
}

/* ---- 1. THIS website ---- */
.first-part {
  position: absolute;
  z-index: 1;
  inset: 0;
  display: flex;
  flex-direction: column;
  padding-top: 12vh;
  padding-bottom: 8vh;
  background: var(--purple);
}
.first-part > *:not(.crack-field) {
  position: relative;
  z-index: 1;
}
.first-part h2 {
  text-align: center;
  font-size: clamp(1.8rem, 5vw, 3rem);
  font-weight: 700;
  margin: 0 0 4vh;
}
.lines {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
}
.appear {
  width: fit-content;
  max-width: 100%;
  padding: clamp(1rem, 3vw, 2.2rem);
  font-size: clamp(1rem, 2.4vw, 1.5rem);
  background: var(--purple);
  border: 1px solid white;
  border-image-slice: 1;
  opacity: 0;
  transition: 1s;
}
.appear-left {
  border-image-source: linear-gradient(to right, var(--purple), var(--white));
  transform: translate(-5vw, 0);
}
.appear-right {
  align-self: flex-end;
  border-image-source: linear-gradient(to left, var(--purple), var(--white));
  transform: translate(5vw, 0);
}
.appear-bottom {
  align-self: center;
  border-image-source: linear-gradient(to top, var(--purple), var(--white));
  transform: translate(0, 5vh);
}
.appear.shown {
  transform: none;
  opacity: 1;
}

/* ---- 2. curtain ---- */
.second-part {
  position: absolute;
  z-index: 2;
  top: 0;
  left: 0;
  width: 100%;
  overflow: hidden;
  background: var(--darkblack);
}
.second-inner {
  position: relative;
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 0 16px;
}
.second-inner > *:not(.crack-field) {
  position: relative;
  z-index: 1;
}
.but {
  margin: 0;
  font-size: clamp(1rem, 2.4vw, 1.4rem);
  color: var(--darkwhite);
}
.second-inner h2 {
  margin: 0.4em 0 0.2em;
  font-size: clamp(1.8rem, 6vw, 4.2rem);
  font-weight: 800;
  line-height: 1.05;
}
.keep {
  margin: 0 0 2rem;
  color: var(--darkwhite);
}
.second-inner img {
  max-width: min(320px, 70vw);
  height: auto;
  border-radius: 6px;
}
.second-part-after {
  position: absolute;
  z-index: 3;
  top: 0;
  left: 0;
  width: 100%;
  height: 10vh;
  margin-top: -5vh;
  border-top: 2px solid var(--white);
  border-bottom: 2px solid var(--white);
  background: rgba(31, 1, 26, 0.4);
  backdrop-filter: blur(10px);
  pointer-events: none;
}

/* ---- 3. letters layer ---- */
.letters-layer {
  --dark: 0;
  position: absolute;
  z-index: 4;
  inset: 0;
  visibility: hidden;
  background: rgba(12, 1, 10, calc(var(--dark) * 0.86));
  backdrop-filter: blur(calc(var(--dark) * 4px));
  color: var(--white);
}
.stage {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
}
.sentence {
  font-family: var(--mono);
  font-weight: 800;
  font-size: clamp(28px, 6.4vw, 104px);
  line-height: 1.15;
  text-align: center;
  max-width: 100%;
}
.word {
  display: inline-block;
  white-space: nowrap;
  margin: 0 0.25em;
}
.letter {
  display: inline-block;
  opacity: 0;
  will-change: transform, opacity;
}
.dot {
  position: absolute;
  left: 0;
  top: 0;
  font-family: var(--mono);
  font-weight: 800;
  font-size: clamp(28px, 6.4vw, 104px);
  transform-origin: 0 50%;
}
.answer {
  position: absolute;
  left: 50%;
  top: 46%;
  width: min(980px, calc(100% - 32px));
  translate: -50% 0;
  text-align: center;
  opacity: var(--in, 0);
}
.drop {
  will-change: transform;
}
.engineer {
  font-size: clamp(1.6rem, 4.4vw, 3.2rem);
  font-weight: 800;
  margin: 0 0 clamp(1rem, 4vh, 2.4rem);
}
.compare {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: clamp(12px, 2.5vw, 28px);
  text-align: left;
}
.side {
  height: 100%;
  padding: clamp(14px, 2vw, 22px);
  border: 1px solid rgba(255, 255, 255, 0.35);
}
.side p {
  margin: 0.4rem 0 0;
  font-size: clamp(1rem, 1.9vw, 1.3rem);
  line-height: 1.4;
}
.label {
  font-family: var(--mono);
  font-size: 0.8rem;
}
.fe {
  opacity: var(--fe, 0);
  transform: translateX(calc((1 - var(--fe, 0)) * -30px));
  color: var(--darkwhite);
}
.se {
  opacity: var(--se, 0);
  transform: translateX(calc((1 - var(--se, 0)) * 30px));
  background: var(--white);
  color: var(--purple);
  border-color: var(--white);
}
.tags {
  list-style: none;
  padding: 0;
  margin: clamp(1rem, 3.5vh, 2rem) 0 0;
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  opacity: var(--tags, 0);
  font-family: var(--mono);
}
.tags li {
  padding: 4px 12px;
  border: 1px solid var(--white);
  font-size: 0.9rem;
}
@media (max-width: 640px) {
  .compare {
    grid-template-columns: 1fr;
  }
  .answer {
    top: 40%;
  }
}
</style>
