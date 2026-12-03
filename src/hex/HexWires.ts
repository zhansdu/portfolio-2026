/**
 * Energy wires: the tall-hexagon grid from the 2024 hexagons.svg, with pulses of light
 * running along it. Every pulse has its own colour, and the wires keep that colour
 * after the pulse has gone through (until the next one repaints them).
 *
 * Used by the hero and by the little "cracks" around the site.
 */

type RGB = [number, number, number]

/** bright versions of the colours the old design cycled through */
export const PULSE_COLORS: RGB[] = [
  [255, 46, 200], // magenta
  [168, 70, 255], // violet
  [40, 255, 150], // green
  [255, 222, 60], // gold
  [70, 120, 255] // blue
]

interface Node {
  x: number
  y: number
  d: number
  edges: number[]
}
interface Edge {
  a: number
  b: number
  len: number
}

export interface WiresOptions {
  /** hexagon size multiplier (1 = 82px pitch like the svg) */
  scale?: number
  period?: number
  speed?: number
  trail?: number
  /** which colour the first pulse gets */
  colorOffset?: number
  background?: string
  /** draw wires that the energy hasn't reached yet (dim), instead of leaving them invisible */
  unpowered?: boolean
}

/** where this canvas sits in the big shared grid (all in the same coordinate space) */
export interface GridPlacement {
  /** top-left corner of the canvas */
  originX: number
  originY: number
  /** any lattice point of the grid (hexagon centre) */
  anchorX: number
  anchorY: number
}

const rgb = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`
const dim = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]

export class HexWires {
  nodes: Node[] = []
  edges: Edge[] = []
  maxD = 0
  minD = 0
  w = 0
  h = 0
  readonly scale: number
  readonly period: number
  readonly speed: number
  readonly trail: number
  readonly colorOffset: number
  readonly background: string
  readonly unpowered: boolean

  constructor(o: WiresOptions = {}) {
    this.scale = o.scale ?? 1
    this.period = o.period ?? 2.8
    this.speed = o.speed ?? 430
    this.trail = o.trail ?? 240
    this.colorOffset = o.colorOffset ?? 0
    this.background = o.background ?? '#1f011a'
    this.unpowered = o.unpowered ?? false
  }

  /**
   * @param seed distance of a node from the energy source, or Infinity if it is not a source.
   *             Distances to everything else are then measured along the wires.
   */
  build(w: number, h: number, seed: (x: number, y: number) => number, grid?: GridPlacement) {
    this.w = w
    this.h = h
    const k = this.scale
    const pitch = 82 * k
    const row = 107 * k
    const side = 62 * k
    const tip = row - side
    const map = new Map<string, number>()
    const seen = new Set<string>()
    const nodes: Node[] = []
    const edges: Edge[] = []
    const node = (x: number, y: number) => {
      const key = `${Math.round(x)}:${Math.round(y)}`
      let id = map.get(key)
      if (id === undefined) {
        id = nodes.length
        nodes.push({ x, y, d: Infinity, edges: [] })
        map.set(key, id)
      }
      return id
    }
    // lattice anchored in the shared grid, so every canvas shows the same wires at the same place
    const ax = grid ? grid.anchorX - grid.originX : w / 2
    const ay = grid ? grid.anchorY - grid.originY : h / 2
    const r0 = Math.floor(-ay / row) - 2
    const r1 = Math.ceil((h - ay) / row) + 2
    const c0 = Math.floor(-ax / pitch) - 2
    const c1 = Math.ceil((w - ax) / pitch) + 2
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const cx = ax + c * pitch + (((r % 2) + 2) % 2 ? pitch / 2 : 0)
        const cy = ay + r * row
        const v = [
          node(cx, cy - side / 2 - tip),
          node(cx + pitch / 2, cy - side / 2),
          node(cx + pitch / 2, cy + side / 2),
          node(cx, cy + side / 2 + tip),
          node(cx - pitch / 2, cy + side / 2),
          node(cx - pitch / 2, cy - side / 2)
        ]
        for (let i = 0; i < 6; i++) {
          const a = Math.min(v[i], v[(i + 1) % 6])
          const b = Math.max(v[i], v[(i + 1) % 6])
          const key = `${a}-${b}`
          if (seen.has(key)) continue
          seen.add(key)
          const id = edges.length
          edges.push({ a, b, len: Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y) })
          nodes[a].edges.push(id)
          nodes[b].edges.push(id)
        }
      }
    }
    for (const n of nodes) n.d = seed(n.x, n.y)
    // multi-source Dijkstra (graphs are small, a plain O(n^2) pick is fine)
    const done = new Uint8Array(nodes.length)
    for (;;) {
      let best = -1
      for (let i = 0; i < nodes.length; i++) if (!done[i] && nodes[i].d < Infinity && (best < 0 || nodes[i].d < nodes[best].d)) best = i
      if (best < 0) break
      done[best] = 1
      for (const eid of nodes[best].edges) {
        const e = edges[eid]
        const o = e.a === best ? e.b : e.a
        const nd = nodes[best].d + e.len
        if (nd < nodes[o].d) nodes[o].d = nd
      }
    }
    this.nodes = nodes
    this.edges = edges
    this.maxD = 0
    this.minD = Infinity
    for (const n of nodes) {
      if (n.d === Infinity) continue
      this.maxD = Math.max(this.maxD, n.d)
      this.minD = Math.min(this.minD, n.d)
    }
    if (this.minD === Infinity) this.minD = 0
  }

  pulseColor(i: number): RGB {
    return PULSE_COLORS[(i + this.colorOffset) % PULSE_COLORS.length]
  }

  /** 0..1, how bright the source is right now (1 = a pulse just left) */
  flash(t: number) {
    if (t < 0) return 0
    return Math.exp(-((t % this.period) / this.period) * 7)
  }

  /** colour of the pulse that most recently left the source */
  currentColor(t: number): RGB {
    return this.pulseColor(Math.max(0, Math.floor(t / this.period)))
  }

  /**
   * @param t seconds since the first pulse left the source (negative = nothing yet)
   */
  draw(ctx: CanvasRenderingContext2D, t: number, reduced = false) {
    const { nodes, edges, speed, period, trail } = this
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = this.background
    ctx.fillRect(0, 0, this.w, this.h)
    if (t < 0 && !this.unpowered) return
    const dead = this.unpowered ? new Path2D() : null

    // 1. wires keep the colour of the last pulse that went through them
    const groups = new Map<number, Path2D>()
    for (const e of edges) {
      const A = nodes[e.a]
      const B = nodes[e.b]
      const near = Math.min(A.d, B.d)
      if (near === Infinity) continue
      const k = Math.floor((t - near / speed) / period)
      if (k < 0) {
        dead?.moveTo(A.x, A.y)
        dead?.lineTo(B.x, B.y)
        continue
      }
      const ci = (k + this.colorOffset) % PULSE_COLORS.length
      let path = groups.get(ci)
      if (!path) groups.set(ci, (path = new Path2D()))
      // the very first pulse is still drawing this wire
      const reach = t * speed - near
      if (k === 0 && reach < e.len) {
        const [n0, n1] = A.d <= B.d ? [A, B] : [B, A]
        const f = reach / e.len
        path.moveTo(n0.x, n0.y)
        path.lineTo(n0.x + (n1.x - n0.x) * f, n0.y + (n1.y - n0.y) * f)
      } else {
        path.moveTo(A.x, A.y)
        path.lineTo(B.x, B.y)
      }
    }
    ctx.lineCap = 'round'
    if (dead) {
      ctx.strokeStyle = 'rgba(120, 90, 140, 0.45)'
      ctx.lineWidth = 3 * Math.max(0.7, this.scale)
      ctx.stroke(dead)
    }
    for (const [ci, path] of groups) {
      ctx.strokeStyle = rgb(dim(PULSE_COLORS[ci], 0.78))
      ctx.lineWidth = 3.2 * Math.max(0.7, this.scale)
      ctx.stroke(path)
    }

    // 2. the pulses themselves, blazing
    ctx.globalCompositeOperation = 'lighter'
    // only the pulses that are passing through this canvas right now
    const newest = Math.min(Math.floor(t / period), Math.floor((t - this.minD / speed) / period))
    const oldest = Math.max(0, Math.ceil((t - (this.maxD + trail + 120) / speed) / period))
    for (let p = newest; p >= oldest; p--) {
      const r = (t - p * period) * speed
      const col = this.pulseColor(p)
      const heads: { x: number; y: number; ux: number; uy: number }[] = []
      for (const e of edges) {
        const A = nodes[e.a]
        const B = nodes[e.b]
        if (Math.min(A.d, B.d) > r || Math.max(A.d, B.d) < r - trail - e.len) continue
        this.lit(ctx, A, B, e.len, r, col, heads)
        this.lit(ctx, B, A, e.len, r, col, heads)
      }
      for (const hd of heads) this.head(ctx, hd, col, reduced)
      if (reduced) break
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private lit(ctx: CanvasRenderingContext2D, from: Node, to: Node, len: number, r: number, col: RGB, heads: { x: number; y: number; ux: number; uy: number }[]) {
    if (from.d > to.d + 0.5) return // lit only from the side closer to the source
    const covered = Math.min(len, r - from.d)
    if (covered <= 0) return
    const tail = Math.max(0, r - from.d - this.trail)
    if (tail >= len) return
    const ux = (to.x - from.x) / len
    const uy = (to.y - from.y) / len
    const x0 = from.x + ux * tail
    const y0 = from.y + uy * tail
    const x1 = from.x + ux * covered
    const y1 = from.y + uy * covered
    const head = r - from.d
    const gx0 = from.x + ux * (head - this.trail)
    const gy0 = from.y + uy * (head - this.trail)
    const gx1 = from.x + ux * head
    const gy1 = from.y + uy * head
    const k = Math.max(0.7, this.scale)

    const wide = ctx.createLinearGradient(gx0, gy0, gx1, gy1)
    wide.addColorStop(0, rgb(col, 0))
    wide.addColorStop(1, rgb(col, 0.35))
    ctx.strokeStyle = wide
    ctx.lineWidth = 18 * k
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()

    const mid = ctx.createLinearGradient(gx0, gy0, gx1, gy1)
    mid.addColorStop(0, rgb(col, 0))
    mid.addColorStop(0.6, rgb(col, 0.6))
    mid.addColorStop(1, rgb(col, 1))
    ctx.strokeStyle = mid
    ctx.lineWidth = 7 * k
    ctx.stroke()

    const core = ctx.createLinearGradient(gx0, gy0, gx1, gy1)
    core.addColorStop(0, 'rgba(255,255,255,0)')
    core.addColorStop(0.7, 'rgba(255,255,255,0.7)')
    core.addColorStop(1, 'rgba(255,255,255,1)')
    ctx.strokeStyle = core
    ctx.lineWidth = 2.6 * k
    ctx.stroke()

    if (covered < len) heads.push({ x: x1, y: y1, ux, uy })
  }

  /** the dot at the front of the pulse: a flickering ball of lightning */
  private head(ctx: CanvasRenderingContext2D, h: { x: number; y: number; ux: number; uy: number }, col: RGB, reduced: boolean) {
    const k = Math.max(0.7, this.scale)
    const flick = reduced ? 1 : 0.75 + Math.random() * 0.5
    const R = 38 * k * flick
    const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, R)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.12, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.3, rgb(col, 0.6))
    g.addColorStop(1, rgb(col, 0))
    ctx.fillStyle = g
    ctx.fillRect(h.x - R, h.y - R, R * 2, R * 2)
    if (reduced) return
    // little electric arcs jumping off the head
    const arcs = 1 + ((Math.random() * 3) | 0)
    for (let a = 0; a < arcs; a++) {
      const ang = Math.atan2(h.uy, h.ux) + Math.PI + (Math.random() - 0.5) * 2.6
      const len = (10 + Math.random() * 26) * k
      let x = h.x
      let y = h.y
      ctx.beginPath()
      ctx.moveTo(x, y)
      const steps = 4
      for (let i = 1; i <= steps; i++) {
        const d = (len * i) / steps
        x = h.x + Math.cos(ang) * d + (Math.random() - 0.5) * 9 * k
        y = h.y + Math.sin(ang) * d + (Math.random() - 0.5) * 9 * k
        ctx.lineTo(x, y)
      }
      ctx.strokeStyle = rgb(col, 0.9)
      ctx.lineWidth = 2.4 * k
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'
      ctx.lineWidth = 1 * k
      ctx.stroke()
    }
  }
}
