<template>
  <section id="home" ref="root" class="home" :class="{ framed }">
    <canvas ref="canvas" class="hex-canvas" aria-hidden="true" />

    <div ref="box" class="box">
      <svg class="frame" aria-hidden="true">
        <rect x="1.5" y="1.5" rx="10" ry="10" pathLength="1" />
      </svg>
      <h1>
        <span>{{ t('hero.hi') }}</span>
        <span>{{ t('hero.iam') }} <em>{{ t('hero.fe') }}</em> {{ t('hero.developer') }}</span>
      </h1>
      <h2>
        <span>{{ t('hero.dont') }}</span>
        <span>{{ t('hero.but') }} <strong>{{ t('hero.do') }}</strong> {{ t('hero.make') }} <strong>{{ t('hero.real') }}</strong></span>
      </h2>
      <p class="squiggle">{{ t('hero.squiggle') }}</p>
      <p class="though">{{ t('hero.though') }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { HexWires } from '@/hex/HexWires'
import { energy } from '@/hex/energy'

const { t } = useI18n()
const root = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const box = ref<HTMLElement>()
const framed = ref(false)

const FRAME_TIME = 1.3 // seconds the white light takes to run around the box
const FIRST_PULSE = FRAME_TIME + 0.15

let wires = new HexWires()
let dpr = 1
let raf = 0
let start = 0
let visible = true
let io: IntersectionObserver | undefined
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function build() {
  const cv = canvas.value!
  const w = cv.clientWidth
  const h = cv.clientHeight
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  cv.width = Math.round(w * dpr)
  cv.height = Math.round(h * dpr)
  const k = w < 640 ? 0.72 : 1
  wires = new HexWires({ scale: k, background: '#0b0009' })
  // the energy comes out of the box border
  const bx = box.value!.getBoundingClientRect()
  const cr = cv.getBoundingClientRect()
  const L = bx.left - cr.left
  const T = bx.top - cr.top
  const R = L + bx.width
  const B = T + bx.height
  wires.build(
    w,
    h,
    (x, y) => {
      const out = Math.hypot(Math.max(L - x, 0, x - R), Math.max(T - y, 0, y - B))
      return out < 50 * k ? out : Infinity
    },
    { originX: 0, originY: 0, anchorX: w / 2, anchorY: h / 2 }
  )
  // tell the rest of the site where the generator is and how the grid lies
  const sx = window.scrollX + cr.left
  const sy = window.scrollY + cr.top
  energy.box = { L: sx + L, T: sy + T, R: sx + R, B: sy + B }
  energy.anchor = { x: sx + w / 2, y: sy + h / 2 }
  energy.scale = k
  energy.version++
  makeCrack(w, h, L, T, R, B)
}

/*
 * The first screen is the outer wall of the site (plain purple) with one huge crack
 * in the middle, so you can see the wires and the generator behind it.
 */
let crack = new Path2D()
let hairlines = new Path2D()
let cx = 0
let cy = 0
function makeCrack(w: number, h: number, L: number, T: number, R: number, B: number) {
  cx = (L + R) / 2
  cy = (T + B) / 2
  const rx = Math.max((R - L) / 2 + 220, w * 0.62)
  const ry = Math.max((B - T) / 2 + 180, h * 0.6)
  // the bottom must close inside the screen, otherwise the next section cuts it with a straight line
  const ryDown = Math.min(ry, h - cy - 14)
  const N = 46
  const pts: [number, number][] = []
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * 0.08
    let k = 0.84 + Math.random() * 0.22
    if (i % 2) k *= 0.93 // jagged teeth
    if (Math.random() < 0.12) k *= 1.18 // splinters going further
    const down = Math.sin(a) > 0
    // lower edge: only small teeth, so it nearly touches the next section
    const kd = 0.9 + Math.random() * 0.1 - (i % 2 ? 0.03 : 0)
    pts.push([cx + Math.cos(a) * rx * k, down ? Math.min(h - 8, cy + Math.sin(a) * ryDown * kd) : cy + Math.sin(a) * ry * k])
  }
  crack = new Path2D()
  crack.moveTo(pts[0][0], pts[0][1])
  for (const [x, y] of pts.slice(1)) crack.lineTo(x, y)
  crack.closePath()
  // hairline cracks running out into the wall
  hairlines = new Path2D()
  for (let i = 0; i < 16; i++) {
    const [sx, sy] = pts[Math.floor(Math.random() * N)]
    let ang = Math.atan2(sy - cy, sx - cx)
    let x = sx
    let y = sy
    hairlines.moveTo(x, y)
    const segs = 3 + Math.floor(Math.random() * 4)
    for (let j = 0; j < segs; j++) {
      ang += (Math.random() - 0.5) * 0.9
      const len = 14 + Math.random() * 34
      x += Math.cos(ang) * len
      y += Math.sin(ang) * len
      hairlines.lineTo(x, y)
    }
  }
}
const easeOut = (v: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 3)

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  if (!visible) return
  const time = (now - start) / 1000
  const ctx = canvas.value!.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const t = time - FIRST_PULSE
  wires.draw(ctx, t, reduced)
  // the box flashes in the colour of the pulse that just left it
  const c = wires.currentColor(t)
  const flash = wires.flash(t)
  drawWall(ctx, time, c, flash)
  const el = box.value!
  el.style.setProperty('--flash', String(wires.flash(t)))
  el.style.setProperty('--pulse', `rgb(${c.map((v) => v | 0).join(',')})`)
  if (!framed.value && time > FRAME_TIME) framed.value = true
}

function drawWall(ctx: CanvasRenderingContext2D, time: number, c: number[], flash: number) {
  const w = canvas.value!.clientWidth
  const h = canvas.value!.clientHeight
  // the wall breaks open right when the light has gone around the box
  const open = reduced ? 1 : easeOut((time - FRAME_TIME + 0.2) / 0.5)
  const hole = new Path2D()
  hole.addPath(crack, new DOMMatrix().translate(cx, cy).scale(Math.max(0.001, open)).translate(-cx, -cy))
  const rgbC = c.map((v) => v | 0).join(',')

  // depth: the wires near the edge sit in the shadow of the wall
  ctx.save()
  ctx.clip(hole)
  ctx.shadowColor = 'rgba(0,0,0,0.95)'
  ctx.shadowBlur = 50
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'
  ctx.lineWidth = 46
  ctx.stroke(hole)
  ctx.restore()

  // the wall itself, glowing a bit from behind every time a pulse goes by
  const wall = new Path2D()
  wall.rect(0, 0, w, h)
  wall.addPath(hole)
  ctx.save()
  ctx.shadowColor = `rgba(${rgbC},${0.25 + flash * 0.6})`
  ctx.shadowBlur = 14 + flash * 30
  ctx.fillStyle = '#1f011a'
  ctx.fill(wall, 'evenodd')
  ctx.restore()

  // broken edge
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'
  ctx.lineWidth = 3
  ctx.stroke(hole)
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'
  ctx.lineWidth = 1.2
  ctx.stroke(hole)
  if (open >= 1) {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'
    ctx.lineWidth = 1.5
    ctx.stroke(hairlines)
    ctx.strokeStyle = `rgba(${rgbC},${0.12 + flash * 0.35})`
    ctx.lineWidth = 0.8
    ctx.stroke(hairlines)
  }
}

let resizeTimer = 0
function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(build, 150)
}

onMounted(async () => {
  await document.fonts?.ready
  build()
  start = performance.now()
  energy.start = start + FIRST_PULSE * 1000
  raf = requestAnimationFrame(frame)
  window.addEventListener('resize', onResize)
  io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
  io.observe(root.value!)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', onResize)
  io?.disconnect()
})
</script>

<style scoped>
.home {
  position: relative;
  height: 100vh;
  height: 100svh;
  min-height: 600px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
  background: var(--purple);
  color: #ededed;
}
.hex-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.box {
  --flash: 0;
  --pulse: #ff2ec8;
  position: relative;
  z-index: 1;
  max-width: 560px;
  padding: 3rem clamp(1.4rem, 5vw, 3rem);
  text-align: center;
  background: var(--purple);
  border-radius: 10px;
  box-shadow:
    0 0 calc(var(--flash) * 70px) calc(var(--flash) * 10px) color-mix(in srgb, var(--pulse) calc(var(--flash) * 80%), transparent),
    0 0 0 3px color-mix(in srgb, color-mix(in srgb, var(--pulse) 60%, black), white calc(var(--flash) * 100%));
}
.home:not(.framed) .box {
  box-shadow: none;
}
.frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.frame rect {
  width: calc(100% - 3px);
  height: calc(100% - 3px);
  fill: none;
  stroke: #fff;
  stroke-width: 3;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  filter: drop-shadow(0 0 6px #fff) drop-shadow(0 0 14px #fff);
  animation: draw-frame 1.3s cubic-bezier(0.6, 0, 0.4, 1) forwards, frame-out 0.8s 1.5s forwards;
}
@keyframes draw-frame {
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes frame-out {
  to {
    opacity: 0;
  }
}
h1,
h2 {
  margin: 0;
  font-weight: 500;
  line-height: 1.3;
}
h1 {
  font-size: clamp(1.5rem, 4vw, 2.1rem);
  margin-bottom: 1.4rem;
}
h2 {
  font-size: clamp(1.15rem, 3vw, 1.6rem);
}
h1 span,
h2 span {
  display: block;
}
strong {
  font-weight: 800;
}
.squiggle {
  margin: 1.4rem 0 0.3rem;
  letter-spacing: 0.1em;
  color: var(--darkwhite);
}
.though {
  margin: 0;
  font-size: 0.85rem;
  color: var(--darkwhite);
}
.box > *:not(.frame) {
  opacity: 0;
  transition: opacity 1s 0.6s;
}
.framed .box > *:not(.frame) {
  opacity: 1;
}

</style>
