/**
 * Tiny retro side-scroller: a samurai vs. spiders.
 * Everything here is in low-res "pixel" units (the host renders the game into a small
 * canvas and scales it up). The host owns the camera; the samurai always stands at
 * camera + width/2. One bite and he is done.
 */
import { P } from './pixel'

export type GameStatus = 'idle' | 'playing' | 'dying' | 'dead'

export interface GameInput {
  left: boolean
  right: boolean
  up: boolean
  down: boolean
  slash: boolean
}

export interface FrameContext {
  camera: number
  camDelta: number
  vw: number
  vh: number
  groundY: number
  /** size of the characters: 1 = samurai is ~112 units tall */
  scale: number
  active: boolean
}

type SpiderKind = 'crawler' | 'jumper' | 'hanger'

interface Spider {
  kind: SpiderKind
  x: number
  vx: number
  h: number
  vy: number
  targetH: number
  size: number
  phase: number
  cooldown: number
  dead: boolean
}

interface Block {
  x0: number
  x1: number
  h: number
  cells: number
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  size: number
}

interface Popup {
  x: number
  y: number
  text: string
  life: number
}

export interface GameCallbacks {
  onScore?: (score: number) => void
  onStatus?: (status: GameStatus) => void
}

/** the swing moves; holding the slash key chains through them forever */
interface Attack {
  dur: number
  from: number
  to: number
  reach: number
  y0: number
  y1: number
  thrust?: boolean
  both?: boolean
}
const ATTACKS: Attack[] = [
  { dur: 0.22, from: 3.45, to: 0.5, reach: 140, y0: -10, y1: 165 }, // overhead cut
  { dur: 0.22, from: 0.35, to: 3.3, reach: 128, y0: 15, y1: 205 }, // rising cut
  { dur: 0.22, from: -0.9, to: 2.1, reach: 132, y0: -10, y1: 120 }, // low sweep
  { dur: 0.2, from: 1.57, to: 1.57, reach: 190, y0: 40, y1: 100, thrust: true }, // thrust
  { dur: 0.34, from: 3.45, to: 3.45 - Math.PI * 2, reach: 138, y0: -10, y1: 175, both: true } // spin
]

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
}
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

export class SamuraiGame {
  status: GameStatus = 'idle'
  score = 0

  private s = 0.25
  private groundY = 160
  private time = 0
  private elapsed = 0
  private spawnTimer = 1
  private blockTimer = 2
  private dyingT = 0
  private shake = 0

  private sam = {
    x: 0,
    y: 0,
    vy: 0,
    facing: 1,
    runPhase: 0,
    running: false,
    runIdle: 0,
    crouch: false,
    attack: -1, // index into ATTACKS, -1 = not attacking
    attackT: 0,
    attackDir: 1,
    combo: 0,
    lastAttackEnd: -10,
    cooldown: 0,
    upHeld: false
  }

  private spiders: Spider[] = []
  private blocks: Block[] = []
  private particles: Particle[] = []
  private popups: Popup[] = []

  constructor(private cb: GameCallbacks = {}) {}

  start() {
    this.score = 0
    this.elapsed = 0
    this.spawnTimer = 1.8
    this.blockTimer = 2.5
    this.spiders = []
    this.blocks = []
    this.popups = []
    this.dyingT = 0
    this.sam.y = 0
    this.sam.vy = 0
    this.setStatus('playing')
    this.cb.onScore?.(0)
  }

  stop() {
    for (const sp of this.spiders) this.burst(sp.x, sp.h + 8 * this.s, 6)
    this.spiders = []
    this.blocks = []
    this.sam.y = 0
    this.setStatus('idle')
  }

  private setStatus(s: GameStatus) {
    this.status = s
    this.cb.onStatus?.(s)
  }

  get samuraiX() {
    return this.sam.x
  }

  /** highest block top under [x0, x1] (0 = the ground) */
  private groundAt(x0: number, x1: number) {
    let g = 0
    for (const b of this.blocks) if (b.x0 < x1 && b.x1 > x0) g = Math.max(g, b.h)
    return g
  }

  /** how far the samurai may actually move by dx before hitting a block */
  tryMove(dx: number) {
    if (this.status !== 'playing') return dx
    const half = 11 * this.s
    const sam = this.sam
    let allowed = dx
    for (const b of this.blocks) {
      if (b.h <= sam.y + 3 * this.s) continue // he is above it
      if (dx > 0 && sam.x + half <= b.x0 + 0.01 && sam.x + half + dx > b.x0) allowed = Math.min(allowed, b.x0 - half - sam.x)
      if (dx < 0 && sam.x - half >= b.x1 - 0.01 && sam.x - half + dx < b.x1) allowed = Math.max(allowed, b.x1 + half - sam.x)
    }
    return dx > 0 ? Math.max(0, allowed) : Math.min(0, allowed)
  }

  /* ---------------- update ---------------- */

  update(dt: number, f: FrameContext, input: GameInput) {
    this.s = f.scale
    this.groundY = f.groundY
    const s = this.s
    const sam = this.sam
    sam.x = f.camera + f.vw / 2
    if (!f.active && this.status === 'playing') return

    if (this.status === 'dying') dt *= 0.35
    this.time += dt

    if (Math.abs(f.camDelta) > 0.05) {
      sam.running = true
      sam.runIdle = 0
      sam.runPhase += (Math.abs(f.camDelta) / s) * 0.04
      sam.facing = Math.sign(f.camDelta)
    } else {
      sam.runIdle += dt
      if (sam.runIdle > 0.12) sam.running = false
    }
    const alive = this.status === 'idle' || this.status === 'playing'
    if (alive && input.left !== input.right) sam.facing = input.right ? 1 : -1

    // gravity, standing on blocks
    const floor = this.groundAt(sam.x - 9 * s, sam.x + 9 * s)
    const onGround = sam.y <= floor + 0.01 && sam.vy <= 0
    if (alive && input.up && !sam.upHeld && onGround) sam.vy = 760 * s
    sam.upHeld = input.up
    sam.vy -= 2300 * s * dt
    sam.y += sam.vy * dt
    if (sam.y <= floor) {
      sam.y = floor
      sam.vy = 0
    }
    sam.crouch = alive && input.down && sam.y <= floor + 0.01 && this.status === 'playing'

    // sword: holding the key keeps swinging, chaining through all the moves
    sam.cooldown -= dt
    if (sam.attack >= 0) {
      sam.attackT += dt
      if (sam.attackT > ATTACKS[sam.attack].dur) {
        sam.attack = -1
        sam.lastAttackEnd = this.time
      }
    }
    if (alive && input.slash && sam.attack < 0 && sam.cooldown <= 0) {
      if (this.time - sam.lastAttackEnd > 0.7) sam.combo = 0
      sam.attack = sam.combo % ATTACKS.length
      sam.combo++
      sam.attackT = 0
      sam.attackDir = sam.facing
      sam.cooldown = 0.04
    }
    this.shake = Math.max(0, this.shake - dt * 3)

    if (this.status === 'playing') {
      this.elapsed += dt
      this.spawn(f, dt)
      this.spawnBlocks(f, dt)
    }
    this.updateSpiders(dt, f)
    this.updateParticles(dt)
    this.blocks = this.blocks.filter((b) => Math.abs((b.x0 + b.x1) / 2 - sam.x) < f.vw * 1.5)

    if (this.status === 'dying') {
      this.dyingT += dt / 0.35
      if (this.dyingT > 1.4) this.setStatus('dead')
    }
  }

  private spawn(f: FrameContext, dt: number) {
    this.spawnTimer -= dt
    if (this.spawnTimer > 0) return
    const s = this.s
    const difficulty = Math.min(1, this.elapsed / 60)
    this.spawnTimer = rand(0.8, 1.4) * (1 - difficulty * 0.5)
    if (this.spiders.filter((sp) => !sp.dead).length >= 3 + Math.floor(difficulty * 5)) return

    const roll = Math.random()
    const kind: SpiderKind = this.elapsed > 4 && roll < 0.28 ? 'jumper' : this.elapsed > 7 && roll < 0.55 ? 'hanger' : 'crawler'
    const side = Math.random() < 0.5 ? -1 : 1
    const base = { h: 0, vy: 0, targetH: 0, phase: Math.random() * 10, cooldown: 0, dead: false }
    if (kind === 'hanger') {
      this.spiders.push({
        ...base,
        kind,
        x: this.sam.x + side * rand(f.vw * 0.2, f.vw * 0.42),
        vx: -side * rand(70, 110) * s,
        h: this.groundY + 10,
        targetH: rand(80, 92) * s,
        size: rand(0.95, 1.15) * s
      })
    } else {
      const speed = kind === 'jumper' ? rand(150, 200) * s : Math.min(460, rand(170, 240) + this.elapsed * 4) * s
      this.spiders.push({ ...base, kind, x: this.sam.x + side * (f.vw / 2 + 20), vx: -side * speed, size: (kind === 'jumper' ? rand(0.95, 1.1) : rand(0.85, 1.2)) * s })
    }
  }

  private spawnBlocks(f: FrameContext, dt: number) {
    this.blockTimer -= dt
    if (this.blockTimer > 0) return
    this.blockTimer = rand(1.8, 3.6)
    const s = this.s
    const cell = 44 * s
    const dir = this.sam.running ? this.sam.facing : Math.random() < 0.5 ? -1 : 1
    const wCells = 1 + Math.floor(Math.random() * 3)
    const cells = Math.random() < 0.35 ? 2 : 1
    const x0 = this.sam.x + dir * (f.vw / 2 + 10) - (dir < 0 ? wCells * cell : 0)
    const x1 = x0 + wCells * cell
    if (this.blocks.some((b) => b.x0 < x1 + cell && b.x1 > x0 - cell)) return
    this.blocks.push({ x0, x1, h: cells * cell, cells })
  }

  private samBox(): Box {
    const s = this.s
    const sam = this.sam
    return { x0: sam.x - 11 * s, x1: sam.x + 11 * s, y0: sam.y, y1: sam.y + (sam.crouch ? 58 : 104) * s }
  }

  private spiderBox(sp: Spider): Box {
    const r = 15 * sp.size
    if (sp.kind === 'hanger') return { x0: sp.x - r * 0.8, x1: sp.x + r * 0.8, y0: sp.h - 11 * sp.size, y1: sp.h + 11 * sp.size }
    return { x0: sp.x - r, x1: sp.x + r, y0: sp.h, y1: sp.h + 18 * sp.size }
  }

  private bladeBox(): Box | null {
    const sam = this.sam
    if (sam.attack < 0) return null
    const A = ATTACKS[sam.attack]
    if (sam.attackT < A.dur * 0.1 || sam.attackT > A.dur * 0.9) return null
    const s = this.s
    const reach = A.reach * s
    const y0 = sam.y + A.y0 * s
    const y1 = sam.y + (sam.crouch ? Math.min(A.y1, 95) : A.y1) * s
    if (A.both) return { x0: sam.x - reach, x1: sam.x + reach, y0, y1 }
    return {
      x0: sam.attackDir > 0 ? sam.x - 12 * s : sam.x - reach,
      x1: sam.attackDir > 0 ? sam.x + reach : sam.x + 12 * s,
      y0,
      y1
    }
  }

  private updateSpiders(dt: number, f: FrameContext) {
    const s = this.s
    const sam = this.sam
    const blade = this.status === 'dying' || this.status === 'dead' ? null : this.bladeBox()
    const body = this.samBox()

    for (const sp of this.spiders) {
      if (sp.dead) continue
      sp.phase += dt * (sp.kind === 'hanger' ? 3 : (Math.abs(sp.vx) / (8 * s)) * 0.25 + 2)
      sp.cooldown -= dt
      const floor = this.groundAt(sp.x - 6 * sp.size, sp.x + 6 * sp.size)
      if (sp.kind === 'hanger') {
        sp.x += sp.vx * dt
        sp.h += (sp.targetH + Math.sin(this.time * 2.4 + sp.phase) * 5 * s - sp.h) * Math.min(1, dt * 3)
      } else if (sp.kind === 'jumper') {
        const dx = sam.x - sp.x
        const grounded = sp.h <= floor + 0.01
        if (grounded) {
          sp.vx = Math.sign(dx) * Math.abs(sp.vx || 170 * s)
          if (Math.abs(dx) < 300 * s && sp.cooldown <= 0 && this.status === 'playing') {
            sp.vy = 720 * s
            sp.vx = Math.sign(dx) * clamp(Math.abs(dx) * 1.5 + 80 * s, 200 * s, 560 * s)
            sp.cooldown = 1.1
          }
        }
        sp.x += sp.vx * dt * (grounded ? 0.8 : 1)
        sp.vy -= 2000 * s * dt
        sp.h = Math.max(floor, sp.h + sp.vy * dt)
        if (sp.h === floor) sp.vy = Math.max(0, sp.vy)
      } else {
        sp.x += sp.vx * dt
        sp.h = floor // crawlers just climb over blocks
      }

      if (blade && overlap(blade, this.spiderBox(sp))) {
        sp.dead = true
        const pts = sp.kind === 'crawler' ? 1 : 2
        this.score += pts
        this.cb.onScore?.(this.score)
        this.burst(sp.x, sp.h + 10 * sp.size, 14)
        this.popups.push({ x: sp.x, y: sp.h + 40 * s, text: `+${pts}`, life: 0.8 })
        continue
      }
      if (this.status === 'playing' && overlap(body, this.spiderBox(sp))) {
        this.dyingT = 0
        this.shake = 1
        this.setStatus('dying')
        this.burst(sam.x, sam.y + 50 * s, 20, P[8])
      }
    }
    this.spiders = this.spiders.filter((sp) => !sp.dead && Math.abs(sp.x - sam.x) < f.vw * 1.2)
  }

  private burst(x: number, y: number, n: number, color?: string) {
    const cols = color ? [color] : [P[6], P[5], P[29], P[19]]
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const v = rand(120, 380) * this.s
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 160 * this.s, life: 0, max: rand(0.4, 0.9), color: cols[Math.floor(Math.random() * cols.length)], size: Math.random() < 0.5 ? 1 : 2 })
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy -= 1000 * this.s * dt
      p.vx *= 1 - dt * 2
      if (p.y < 0) {
        p.y = 0
        p.vy *= -0.25
        p.vx *= 0.5
      }
    }
    this.particles = this.particles.filter((p) => p.life < p.max)
    for (const p of this.popups) {
      p.life -= dt
      p.y += 50 * this.s * dt
    }
    this.popups = this.popups.filter((p) => p.life > 0)
  }

  /* ---------------- drawing ---------------- */

  draw(ctx: CanvasRenderingContext2D, f: FrameContext) {
    const cam = f.camera
    ctx.save()
    if (this.shake > 0) ctx.translate(Math.round(rand(-2, 2) * this.shake), Math.round(rand(-1, 1) * this.shake))
    const sx = (x: number) => x - cam
    const gy = this.groundY

    for (const b of this.blocks) this.drawBlock(ctx, b, sx(b.x0))

    // shadows (solid, it's retro)
    ctx.fillStyle = P[14]
    const shadow = (x: number, h: number, w: number) => {
      const floor = this.groundAt(x - 2, x + 2)
      const k = 1 / (1 + (h - floor) / (80 * this.s))
      ctx.beginPath()
      ctx.ellipse(Math.round(sx(x)), gy - floor + 1, Math.max(2, w * k), Math.max(1, w * 0.25 * k), 0, 0, Math.PI * 2)
      ctx.fill()
    }
    shadow(this.sam.x, this.sam.y, 26 * this.s)
    for (const sp of this.spiders) if (sp.kind !== 'hanger') shadow(sp.x, sp.h, 18 * sp.size)

    for (const sp of this.spiders) this.drawSpider(ctx, sp, sx(sp.x))
    this.drawSamurai(ctx, sx(this.sam.x))

    for (const p of this.particles) {
      if (p.life / p.max > 0.85) continue
      ctx.fillStyle = p.color
      ctx.fillRect(Math.round(sx(p.x)), Math.round(gy - p.y), p.size, p.size)
    }

    ctx.font = `8px "Press Start 2P", monospace`
    ctx.textAlign = 'center'
    for (const p of this.popups) {
      const x = Math.round(sx(p.x))
      const y = Math.round(gy - p.y)
      ctx.fillStyle = P[25]
      ctx.fillText(p.text, x + 1, y + 1)
      ctx.fillStyle = P[11]
      ctx.fillText(p.text, x, y)
    }
    ctx.restore()
  }

  private drawBlock(ctx: CanvasRenderingContext2D, b: Block, x: number) {
    const gy = this.groundY
    const w = b.x1 - b.x0
    const cell = b.h / b.cells
    const top = gy - b.h
    ctx.fillStyle = P[22]
    ctx.fillRect(Math.round(x), Math.round(top), Math.round(w), Math.round(b.h))
    for (let r = 0; r < b.cells * 2; r++) {
      const y = top + (r * cell) / 2
      const off = r % 2 ? cell / 2 : 0
      for (let c = -1; c * cell < w; c++) {
        const bx = x + c * cell + off
        const x0 = Math.max(x, bx) + 1
        const x1 = Math.min(x + w, bx + cell) - 1
        if (x1 - x0 < 1) continue
        ctx.fillStyle = P[21]
        ctx.fillRect(Math.round(x0), Math.round(y + 1), Math.round(x1 - x0), Math.round(cell / 2 - 2))
        ctx.fillStyle = P[20]
        ctx.fillRect(Math.round(x0), Math.round(y + 1), Math.round(x1 - x0), 1)
      }
    }
    ctx.strokeStyle = P[24]
    ctx.lineWidth = 1
    ctx.strokeRect(Math.round(x) + 0.5, Math.round(top) + 0.5, Math.round(w) - 1, Math.round(b.h) - 1)
  }

  private drawSpider(ctx: CanvasRenderingContext2D, sp: Spider, x: number) {
    const gy = this.groundY
    const z = sp.size
    ctx.save()
    if (sp.kind === 'hanger') {
      ctx.fillStyle = P[20]
      ctx.fillRect(Math.round(x), 0, 1, Math.round(gy - sp.h - 8 * z))
      ctx.translate(Math.round(x), Math.round(gy - sp.h))
      ctx.scale(z, z)
      ctx.rotate(Math.PI / 2)
      this.spiderBody(ctx, sp.phase, 'widow', true)
    } else {
      const dir = sp.vx >= 0 ? 1 : -1
      ctx.translate(Math.round(x), Math.round(gy - sp.h))
      ctx.scale(z * dir, z)
      this.spiderBody(ctx, sp.phase, sp.kind === 'jumper' ? 'jumper' : 'crawler', sp.vy !== 0)
    }
    ctx.restore()
  }

  private spiderBody(ctx: CanvasRenderingContext2D, phase: number, type: 'crawler' | 'jumper' | 'widow', airborne: boolean) {
    const by = -12
    const pal =
      type === 'jumper'
        ? { body: P[4], dark: P[5], mark: P[2] }
        : type === 'widow'
          ? { body: P[24], dark: P[25], mark: P[26] }
          : { body: P[6], dark: P[25], mark: P[31] }
    ctx.lineCap = 'butt'
    ctx.lineJoin = 'miter'
    const legs = (far: boolean) => {
      ctx.strokeStyle = far ? pal.dark : pal.body
      ctx.lineWidth = 4
      for (let i = 0; i < 4; i++) {
        const hipX = 2 + i * 3
        const t = phase + i * 1.7 + (far ? Math.PI : 0)
        const reach = (i - 1.3) * 11
        const lift = airborne ? 0 : Math.max(0, Math.sin(t)) * 5
        ctx.beginPath()
        ctx.moveTo(hipX, by)
        ctx.lineTo(hipX + reach * 0.75 + Math.cos(t) * 3, by - 14)
        ctx.lineTo(hipX + reach * 1.45 + Math.cos(t) * 5, airborne ? by + 8 : -lift)
        ctx.stroke()
      }
    }
    legs(true)
    ctx.fillStyle = pal.body
    ctx.beginPath()
    ctx.ellipse(-10, by - 2, 15, 11, -0.12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = pal.mark
    ctx.fillRect(-14, by - 6, 7, 5)
    ctx.fillStyle = pal.dark
    ctx.beginPath()
    ctx.ellipse(8, by, 9, 7.5, 0, 0, Math.PI * 2)
    ctx.fill()
    legs(false)
    ctx.fillStyle = type === 'widow' ? P[26] : P[8]
    ctx.fillRect(11, by - 4, 5, 4)
  }

  private drawSamurai(ctx: CanvasRenderingContext2D, sx: number) {
    const sam = this.sam
    const s = this.s
    const t = this.time
    const dying = this.status === 'dying' || this.status === 'dead'

    type V = { x: number; y: number }
    const at = (o: V, ang: number, len: number): V => ({ x: o.x + Math.sin(ang) * len, y: o.y + Math.cos(ang) * len })
    const air = sam.vy !== 0
    const A = sam.attack >= 0 ? ATTACKS[sam.attack] : null
    const atk = A ? sam.attackT / A.dur : -1
    const q = atk >= 0 ? 1 - Math.pow(1 - Math.min(1, atk), 3) : 0

    // ---- pose ----
    let hipY = -50
    let lean = 0.06
    const legA: [number, number][] = []
    if (sam.crouch) {
      hipY = -30
      lean = 0.35
      legA.push([1.3, -0.15], [0.25, -1.25])
    } else if (air) {
      lean = 0.14
      legA.push([1.0, -0.3], [-0.3, -1.3])
    } else if (sam.running) {
      const p = sam.runPhase
      hipY = -50 - Math.abs(Math.sin(p)) * 4
      lean = 0.3
      for (const ph of [p, p + Math.PI]) {
        const th = Math.sin(ph) * 0.95
        legA.push([th, th - (0.2 + 1.15 * Math.max(0, -Math.cos(ph)))])
      }
    } else {
      hipY = -50 + (Math.sin(t * 2.2) > 0.6 ? -2 : 0)
      legA.push([0.32, 0.12], [-0.26, -0.12])
    }
    if (A?.thrust) lean += Math.sin(Math.PI * q) * 0.3

    const hip = { x: 0, y: hipY }
    const neck = { x: Math.sin(lean) * 36, y: hipY - Math.cos(lean) * 36 }
    const head = { x: neck.x + Math.sin(lean) * 11, y: neck.y - Math.cos(lean) * 11 }
    const shoulder = { x: neck.x - 2, y: neck.y + 4 }
    const knees = legA.map(([th]) => at(hip, th, 25))
    const feet = legA.map(([, sh], i) => at(knees[i], sh, 25))

    const swing = sam.running && !air ? Math.sin(sam.runPhase) : 0
    let armA: number, foreA: number, bladeA: number
    let ext = 1
    if (A) {
      bladeA = A.from + (A.to - A.from) * q
      if (A.thrust) {
        armA = 1.45
        foreA = 1.57
        ext = 1 + Math.sin(Math.PI * q) * 0.45
      } else {
        armA = bladeA - 0.45
        foreA = armA - 0.1
      }
    } else if (sam.running || air) {
      armA = -0.3
      foreA = 0.25
      bladeA = -2.1
    } else if (sam.crouch) {
      armA = 1.0
      foreA = 1.5
      bladeA = 1.95
    } else {
      armA = 0.7
      foreA = 1.35
      bladeA = 2.5
    }
    const elbow = at(shoulder, armA, 17 * ext)
    const hand = at(elbow, foreA, 15 * ext)
    const bElbow = at(shoulder, -swing * 0.8 - 0.15, 16)
    const bHand = at(bElbow, -swing * 0.8 + 0.4, 14)

    ctx.save()
    ctx.translate(Math.round(sx), Math.round(this.groundY - sam.y))
    ctx.scale(s * sam.facing, s)
    if (dying) ctx.rotate(-Math.min(1, this.dyingT * 1.4) * 1.35)
    ctx.lineCap = 'butt'
    ctx.lineJoin = 'miter'

    const OUT = P[25]
    const limb = (pts: V[], width: number, color: string) => {
      ctx.strokeStyle = OUT
      ctx.lineWidth = width + 6
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y)
      ctx.stroke()
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    }
    const poly = (pts: V[], fill: string) => {
      ctx.beginPath()
      ctx.moveTo(pts[0].x, pts[0].y)
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y)
      ctx.closePath()
      ctx.strokeStyle = OUT
      ctx.lineWidth = 6
      ctx.stroke()
      ctx.fillStyle = fill
      ctx.fill()
    }
    const T = (x: number, y: number): V => ({
      x: hip.x + x * Math.cos(lean) - y * Math.sin(lean),
      y: hip.y + x * Math.sin(lean) + y * Math.cos(lean)
    })

    // slash trail
    if (A && atk < 0.85) {
      ctx.fillStyle = P[19]
      if (A.thrust) {
        const tip = at(hand, bladeA, 66)
        ctx.fillRect(Math.min(hand.x, tip.x) - 30, tip.y - 6, Math.abs(tip.x - hand.x) + 40, 4)
        ctx.fillRect(Math.min(hand.x, tip.x) - 10, tip.y + 4, Math.abs(tip.x - hand.x) + 10, 3)
      } else {
        const r = 32 * ext + 66
        const th0 = Math.PI / 2 - A.from
        const th1 = Math.PI / 2 - bladeA
        const ccw = A.to > A.from
        ctx.beginPath()
        ctx.arc(shoulder.x, shoulder.y, r, th0, th1, ccw)
        ctx.arc(shoulder.x, shoulder.y, r - 22, th1, th0, !ccw)
        ctx.closePath()
        ctx.fill()
      }
    }

    limb([shoulder, bElbow, bHand], 9, P[23])

    for (const i of [1, 0]) {
      limb([hip, knees[i], feet[i]], 16, i ? P[24] : P[23])
      ctx.fillStyle = P[19]
      ctx.fillRect(feet[i].x - 4, feet[i].y - 5, 12, 6)
    }

    // armoured skirt
    for (let k = -1; k <= 1; k++) {
      const off = k * 9
      const sw = sam.running ? Math.sin(sam.runPhase * 2) * 0.1 * (k + 1) : 0
      const p0 = T(off - 6, -2)
      const p1 = T(off + 6, -2)
      poly([p0, p1, { x: p1.x + Math.sin(sw) * 20 + 2, y: p1.y + 20 }, { x: p0.x + Math.sin(sw) * 20 - 2, y: p0.y + 20 }], P[7])
    }
    // chest
    poly([T(-12, 0), T(13, 0), T(16, -34), T(-13, -34)], P[8])
    ctx.fillStyle = P[10]
    for (let l = 1; l < 6; l += 2) {
      const a = T(-11, -l * 5.7)
      ctx.save()
      ctx.translate(a.x, a.y)
      ctx.rotate(lean)
      ctx.fillRect(0, -1.5, 24, 3)
      ctx.restore()
    }

    // head: neck guard, face, helmet, golden horns
    poly([{ x: head.x - 14, y: head.y - 2 }, { x: head.x + 4, y: head.y - 2 }, { x: head.x + 2, y: head.y + 8 }, { x: head.x - 16, y: head.y + 6 }], P[7])
    ctx.fillStyle = OUT
    ctx.beginPath()
    ctx.arc(head.x + 1.5, head.y + 1, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = P[30]
    ctx.beginPath()
    ctx.arc(head.x + 1.5, head.y + 1, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = OUT
    ctx.fillRect(head.x + 4, head.y - 1, 4, 4)
    ctx.fillStyle = P[23]
    ctx.beginPath()
    ctx.ellipse(head.x, head.y - 4, 13, 10, 0, Math.PI, 0)
    ctx.fill()
    ctx.fillRect(head.x - 13, head.y - 5, 28, 4)
    ctx.strokeStyle = P[11]
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(head.x + 6, head.y - 10)
    ctx.lineTo(head.x + 14, head.y - 20)
    ctx.lineTo(head.x + 12, head.y - 30)
    ctx.moveTo(head.x + 6, head.y - 10)
    ctx.lineTo(head.x + 4, head.y - 22)
    ctx.lineTo(head.x - 2, head.y - 30)
    ctx.stroke()

    // shoulder plate + sword arm
    const sodeA = Math.max(-0.4, Math.min(0.9, armA * 0.35))
    const s0 = { x: shoulder.x - 6, y: shoulder.y - 4 }
    const s1 = { x: shoulder.x + 7, y: shoulder.y - 4 }
    poly([s0, s1, at(s1, sodeA, 17), at(s0, sodeA, 17)], P[8])
    limb([shoulder, elbow, hand], 9, P[24])

    // katana
    const tip = at(hand, bladeA, 64)
    const butt = at(hand, bladeA + Math.PI, 15)
    limb([hand, butt], 5, P[25])
    ctx.strokeStyle = OUT
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(hand.x, hand.y)
    ctx.lineTo(tip.x, tip.y)
    ctx.stroke()
    ctx.strokeStyle = P[20]
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillStyle = P[10]
    ctx.fillRect(hand.x - 4, hand.y - 4, 8, 8)
    ctx.restore()
  }
}
