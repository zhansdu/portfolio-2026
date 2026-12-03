<template>
  <canvas ref="canvas" class="crack" :style="style" aria-hidden="true" />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { HexWires } from '@/hex/HexWires'
import { ENERGY, arrival, energy, energyTime, speedAt, wireDistance } from '@/hex/energy'

/**
 * A crack in the wall. Behind it: the same wires that run under the whole site,
 * always standing upright, with the pulses that come from the generator on the first screen.
 * Only the slit is rotated, never the wires.
 */
const props = defineProps<{ x: number; y: number; w: number; h: number; angle: number; seed: number }>()

const rad = (props.angle * Math.PI) / 180
// the canvas is upright and just big enough to hold the rotated slit
const CW = Math.ceil(Math.abs(props.w * Math.cos(rad)) + Math.abs(props.h * Math.sin(rad)))
const CH = Math.ceil(Math.abs(props.w * Math.sin(rad)) + Math.abs(props.h * Math.cos(rad)))

const canvas = ref<HTMLCanvasElement>()
const style = computed(() => ({
  left: props.x + '%',
  top: props.y + '%',
  width: CW + 'px',
  height: CH + 'px'
}))

const rnd = (() => {
  let s = props.seed * 9301 + 49297
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
})()

let wires: HexWires | null = null
let builtVersion = -1
let shape: Path2D
let branches: Path2D
let raf = 0
let visible = false
let io: IntersectionObserver | undefined
let dpr = 1
/** distance (along the wires) from the generator to the middle of this crack */
let dc = 0
let localSpeed = ENERGY.nearSpeed
const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** a torn, lightning-ish slit, drawn flat and then rotated into the upright canvas */
function makeShape(w: number, h: number) {
  const top: [number, number][] = []
  const bottom: [number, number][] = []
  const steps = 14
  let yc = h / 2
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = 6 + t * (w - 12) + (rnd() - 0.5) * (w / steps) * 0.6
    yc += (rnd() - 0.5) * h * 0.22
    yc = Math.min(h * 0.68, Math.max(h * 0.32, yc))
    const half = Math.pow(Math.sin(Math.PI * t), 0.75) * h * (0.16 + rnd() * 0.2) + 1
    top.push([x, yc - half])
    bottom.push([x + (rnd() - 0.5) * 6, yc + half * (0.6 + rnd() * 0.6)])
  }
  const p = new Path2D()
  p.moveTo(top[0][0], top[0][1])
  for (const [x, y] of top.slice(1)) p.lineTo(x, y)
  for (const [x, y] of [...bottom].reverse()) p.lineTo(x, y)
  p.closePath()
  const b = new Path2D()
  for (let i = 0; i < 6; i++) {
    const [sx, sy] = (rnd() < 0.5 ? top : bottom)[1 + Math.floor(rnd() * (steps - 2))]
    let x = sx
    let y = sy
    b.moveTo(x, y)
    const dir = sy < h / 2 ? -1 : 1
    for (let k = 0; k < 3; k++) {
      x += (rnd() - 0.5) * 24
      y += dir * (4 + rnd() * 10)
      b.lineTo(x, y)
    }
  }
  const m = new DOMMatrix().translate(CW / 2, CH / 2).rotate(props.angle).translate(-w / 2, -h / 2)
  shape = new Path2D()
  shape.addPath(p, m)
  branches = new Path2D()
  branches.addPath(b, m)
}

/** cut our piece out of the big wire grid, at the place this crack really is on the page */
function build() {
  const r = canvas.value!.getBoundingClientRect()
  const ox = r.left + window.scrollX
  const oy = r.top + window.scrollY
  dc = wireDistance(ox + CW / 2, oy + CH / 2)
  localSpeed = speedAt(dc)
  wires = new HexWires({
    scale: energy.scale,
    period: ENERGY.period,
    speed: localSpeed,
    trail: localSpeed > ENERGY.nearSpeed ? 380 : 240,
    background: '#0b0009',
    unpowered: true
  })
  wires.build(CW, CH, (x, y) => wireDistance(ox + x, oy + y), {
    originX: ox,
    originY: oy,
    anchorX: energy.anchor.x,
    anchorY: energy.anchor.y
  })
  builtVersion = energy.version
}

function frame(now: number) {
  raf = requestAnimationFrame(frame)
  if (!visible) return
  if (!wires || builtVersion !== energy.version) build()
  const ctx = canvas.value!.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, CW, CH)
  // pulses travel at localSpeed here; shift time so they arrive exactly when the generator's wave does
  const t = energyTime(now) - arrival(dc) + dc / localSpeed
  // the pulse that most recently passed the middle of the crack
  const tMid = t - dc / localSpeed
  const flash = wires!.flash(tMid)
  const c = tMid >= 0 ? wires!.currentColor(tMid) : [120, 90, 140]

  ctx.save()
  ctx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.25 + flash * 0.5})`
  ctx.lineWidth = 1
  ctx.stroke(branches)
  ctx.shadowColor = `rgba(${c[0]},${c[1]},${c[2]},${0.3 + flash * 0.7})`
  ctx.shadowBlur = 8 + flash * 22
  ctx.fillStyle = '#000'
  ctx.fill(shape)
  ctx.restore()

  ctx.save()
  ctx.clip(shape)
  wires!.draw(ctx, t, reduced)
  ctx.restore()

  ctx.strokeStyle = 'rgba(0,0,0,0.85)'
  ctx.lineWidth = 2.5
  ctx.stroke(shape)
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 1
  ctx.stroke(shape)
}

let resizeTimer = 0
function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => (wires = null), 200)
}

onMounted(() => {
  dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.value!.width = Math.round(CW * dpr)
  canvas.value!.height = Math.round(CH * dpr)
  makeShape(props.w, props.h)
  raf = requestAnimationFrame(frame)
  io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: '100px' })
  io.observe(canvas.value!)
  window.addEventListener('resize', onResize)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  io?.disconnect()
  window.removeEventListener('resize', onResize)
})
</script>

<style scoped>
.crack {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 0;
}
</style>
