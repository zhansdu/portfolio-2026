/**
 * Daylight scenery for the samurai section, drawn on canvas.
 * Everything is procedural, but deterministic: the same world x always gets the same tree.
 */

const hash = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

type Sprite = HTMLCanvasElement

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return c
}

/** tint a sprite towards the sky colour to fake distance haze */
function haze(src: Sprite, color: string, amount: number): Sprite {
  const c = makeCanvas(src.width, src.height)
  const x = c.getContext('2d')!
  x.drawImage(src, 0, 0)
  x.globalCompositeOperation = 'source-atop'
  x.globalAlpha = amount
  x.fillStyle = color
  x.fillRect(0, 0, c.width, c.height)
  return c
}

function pine(h: number, seed: number): Sprite {
  const w = h * 0.62
  const c = makeCanvas(w, h)
  const x = c.getContext('2d')!
  const cx = w / 2
  // trunk
  x.fillStyle = '#5a3b26'
  x.fillRect(cx - h * 0.025, h * 0.7, h * 0.05, h * 0.3)
  const tiers = 5
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1)
    const top = h * (0.02 + t * 0.55)
    const bottom = top + h * 0.26
    const half = w * (0.18 + t * 0.32)
    const g = x.createLinearGradient(cx - half, 0, cx + half, 0)
    g.addColorStop(0, '#1f4a2c')
    g.addColorStop(0.55, '#2f6b3a')
    g.addColorStop(1, '#3f8248')
    x.fillStyle = g
    x.beginPath()
    x.moveTo(cx, top)
    // jagged lower edge
    const steps = 7
    x.lineTo(cx + half, bottom)
    for (let s = steps; s >= 0; s--) {
      const px = cx - half + (2 * half * s) / steps
      x.lineTo(px, bottom - (s % 2 ? h * 0.025 : 0) - hash(seed + i * 10 + s) * h * 0.015)
    }
    x.closePath()
    x.fill()
  }
  return c
}

function blossomTree(h: number, seed: number, palette: string[]): Sprite {
  const w = h * 1.05
  const c = makeCanvas(w, h)
  const x = c.getContext('2d')!
  const cx = w / 2
  // trunk + two branches
  x.strokeStyle = '#4b3022'
  x.lineCap = 'round'
  x.lineWidth = h * 0.06
  x.beginPath()
  x.moveTo(cx, h)
  x.quadraticCurveTo(cx - h * 0.04, h * 0.7, cx + h * 0.02, h * 0.5)
  x.stroke()
  x.lineWidth = h * 0.03
  x.beginPath()
  x.moveTo(cx, h * 0.62)
  x.quadraticCurveTo(cx - h * 0.15, h * 0.5, cx - h * 0.28, h * 0.42)
  x.moveTo(cx + h * 0.01, h * 0.58)
  x.quadraticCurveTo(cx + h * 0.16, h * 0.48, cx + h * 0.3, h * 0.4)
  x.stroke()
  // canopy: lots of overlapping blobs, darker underneath
  const blobs = 70
  for (let i = 0; i < blobs; i++) {
    const a = hash(seed + i) * Math.PI * 2
    const rr = Math.sqrt(hash(seed + i * 3.1)) * 0.92
    const bx = cx + Math.cos(a) * rr * w * 0.44
    const by = h * 0.36 + Math.sin(a) * rr * h * 0.26
    const r = h * (0.07 + hash(seed + i * 7.7) * 0.06)
    const lower = (by - h * 0.1) / (h * 0.55) // 0 top … 1 bottom
    const col = palette[Math.min(palette.length - 1, Math.floor(lower * palette.length + hash(seed + i) * 1.2))]
    x.fillStyle = col
    x.beginPath()
    x.arc(bx, by, r, 0, Math.PI * 2)
    x.fill()
  }
  return c
}

const SAKURA = ['#fde7ef', '#f9cfe0', '#f4b3cc', '#e894b3', '#cf7898']
const LEAFY = ['#9bd06a', '#7cbd55', '#5fa143', '#4a8636', '#3a6e2c']

interface Layer {
  parallax: number
  sprites: Sprite[]
  spacing: number
  baseY: number
  scaleVar: number
  seed: number
}

interface Petal {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  size: number
}

export class Scenery {
  private vw = 0
  private vh = 0
  private groundY = 0
  private layers: Layer[] = []
  private petals: Petal[] = []
  private skyGrad: CanvasGradient | null = null
  private lastCam = 0

  layout(vw: number, vh: number, groundY: number, ctx: CanvasRenderingContext2D) {
    this.vw = vw
    this.vh = vh
    this.groundY = groundY
    const s = vh / 800
    const skyHaze = '#cfe3f2'
    const midTrees = [pine(70 * s, 1), blossomTree(60 * s, 2, LEAFY), pine(85 * s, 3), blossomTree(55 * s, 4, SAKURA)]
    const nearTrees = [pine(150 * s, 11), blossomTree(130 * s, 12, SAKURA), blossomTree(120 * s, 13, LEAFY), pine(170 * s, 14)]
    const bigTrees = [blossomTree(300 * s, 21, SAKURA), pine(340 * s, 22), blossomTree(280 * s, 23, LEAFY), blossomTree(320 * s, 24, SAKURA)]
    this.layers = [
      { parallax: 0.2, sprites: midTrees.map((t) => haze(t, skyHaze, 0.55)), spacing: 46 * s, baseY: groundY - vh * 0.13, scaleVar: 0.5, seed: 100 },
      { parallax: 0.42, sprites: nearTrees.map((t) => haze(t, skyHaze, 0.25)), spacing: 120 * s, baseY: groundY - vh * 0.045, scaleVar: 0.4, seed: 200 },
      { parallax: 0.72, sprites: bigTrees, spacing: 520 * s, baseY: groundY - 4, scaleVar: 0.3, seed: 300 }
    ]
    this.skyGrad = ctx.createLinearGradient(0, 0, 0, groundY)
    this.skyGrad.addColorStop(0, '#3f8fdc')
    this.skyGrad.addColorStop(0.55, '#8cc4ef')
    this.skyGrad.addColorStop(0.9, '#dcebf3')
    this.skyGrad.addColorStop(1, '#f6ead6')
    this.petals = Array.from({ length: Math.round(vw / 12) }, () => this.newPetal(true))
  }

  private newPetal(anywhere: boolean): Petal {
    const s = this.vh / 800
    return {
      x: anywhere ? Math.random() * this.vw : this.vw + 20,
      y: anywhere ? Math.random() * this.vh : Math.random() * this.vh * 0.7,
      vx: -(20 + Math.random() * 50) * s,
      vy: (15 + Math.random() * 25) * s,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 3,
      size: Math.max(1, (3 + Math.random() * 3) * s)
    }
  }

  private ridge(x: number, seed: number, amp: number) {
    return (
      Math.sin(x * 0.0016 + seed) * amp * 0.5 +
      Math.sin(x * 0.0041 + seed * 2.3) * amp * 0.3 +
      Math.abs(Math.sin(x * 0.0093 + seed * 0.7)) * amp * 0.25
    )
  }

  /** sky, sun, mountains, hills, trees, meadow and the path. */
  drawBack(ctx: CanvasRenderingContext2D, cam: number, time: number) {
    const { vw, vh, groundY: gy } = this
    const s = vh / 800
    ctx.fillStyle = this.skyGrad!
    ctx.fillRect(0, 0, vw, gy)

    // sun
    const sx = vw * 0.2 - cam * 0.01
    const sy = vh * 0.16
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, vh * 0.5)
    glow.addColorStop(0, 'rgba(255,250,225,0.95)')
    glow.addColorStop(0.08, 'rgba(255,244,200,0.75)')
    glow.addColorStop(0.3, 'rgba(255,240,200,0.18)')
    glow.addColorStop(1, 'rgba(255,240,200,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, vw, gy)
    ctx.fillStyle = '#fffdf2'
    ctx.beginPath()
    ctx.arc(sx, sy, vh * 0.045, 0, Math.PI * 2)
    ctx.fill()

    // small far clouds
    for (let i = 0; i < 6; i++) {
      const span = vw * 1.8
      const cx = ((((hash(i + 40) * span - cam * 0.04 - time * 6) % span) + span) % span) - vw * 0.3
      const cy = vh * (0.08 + hash(i + 50) * 0.25)
      const cw = (90 + hash(i + 60) * 120) * s
      ctx.fillStyle = 'rgba(255,255,255,0.75)'
      for (let k = 0; k < 5; k++) {
        ctx.beginPath()
        ctx.ellipse(cx + (k - 2) * cw * 0.22, cy - Math.sin((k / 4) * Math.PI) * cw * 0.12, cw * 0.22, cw * 0.14, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // far mountains with snow
    const mBase = gy - vh * 0.12
    const farX = cam * 0.06
    const mg = ctx.createLinearGradient(0, mBase - vh * 0.35, 0, mBase)
    mg.addColorStop(0, '#93a9c8')
    mg.addColorStop(1, '#c4d5e6')
    ctx.fillStyle = mg
    ctx.beginPath()
    ctx.moveTo(0, gy)
    for (let x = 0; x <= vw + 16; x += 16) {
      const wx = x + farX
      const peak = Math.max(0, 1 - Math.abs(((wx % 2600) + 2600) % 2600 - 1300) / 520) // one tall volcano every 2600px
      ctx.lineTo(x, mBase - this.ridge(wx, 1, vh * 0.12) - peak * peak * vh * 0.2 - vh * 0.06)
    }
    ctx.lineTo(vw, gy)
    ctx.closePath()
    ctx.fill()
    // snow caps: redraw the top band in white, clipped to the mountain shape
    ctx.save()
    ctx.clip()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    for (let x = 0; x <= vw + 16; x += 16) {
      const wx = x + farX
      ctx.lineTo(x, mBase - vh * 0.215 + Math.sin(wx * 0.05) * 4 * s + Math.sin(wx * 0.013) * 6 * s)
    }
    ctx.lineTo(vw, 0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // haze band
    const hz = ctx.createLinearGradient(0, mBase - vh * 0.08, 0, gy)
    hz.addColorStop(0, 'rgba(225,236,244,0)')
    hz.addColorStop(1, 'rgba(225,236,244,0.75)')
    ctx.fillStyle = hz
    ctx.fillRect(0, mBase - vh * 0.08, vw, gy - mBase + vh * 0.08)

    // rolling hills: two bands
    const hills = [
      { p: 0.2, base: gy - vh * 0.1, amp: vh * 0.07, seed: 4, top: '#9cc493', bottom: '#b9d6b0' },
      { p: 0.42, base: gy - vh * 0.03, amp: vh * 0.05, seed: 9, top: '#6fa65a', bottom: '#86b86c' }
    ]
    hills.forEach((hl, i) => {
      const g = ctx.createLinearGradient(0, hl.base - hl.amp, 0, gy)
      g.addColorStop(0, hl.top)
      g.addColorStop(1, hl.bottom)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(0, gy + 2)
      for (let x = 0; x <= vw + 16; x += 16) ctx.lineTo(x, hl.base - this.ridge(x + cam * hl.p, hl.seed, hl.amp))
      ctx.lineTo(vw, gy + 2)
      ctx.closePath()
      ctx.fill()
      this.drawTrees(ctx, this.layers[i], cam, (x) => hl.base - this.ridge(x + cam * hl.p, hl.seed, hl.amp))
    })

    // meadow
    const meadow = ctx.createLinearGradient(0, gy - 6, 0, vh)
    meadow.addColorStop(0, '#7fb94a')
    meadow.addColorStop(0.4, '#5f9b35')
    meadow.addColorStop(1, '#3f7424')
    ctx.fillStyle = meadow
    ctx.fillRect(0, gy - 6, vw, vh - gy + 6)

    // big trees right behind the path
    this.drawTrees(ctx, this.layers[2], cam, () => gy + 2)

    // dirt path the samurai runs on
    const pathTop = gy - 3 * s
    const pathH = 22 * s
    const pg = ctx.createLinearGradient(0, pathTop, 0, pathTop + pathH)
    pg.addColorStop(0, '#d9b98a')
    pg.addColorStop(1, '#b8915f')
    ctx.fillStyle = pg
    ctx.fillRect(0, pathTop, vw, pathH)
    // pebbles
    ctx.fillStyle = 'rgba(120,90,60,0.45)'
    const step = 23
    const first = Math.floor(cam / step)
    for (let i = first; i < first + vw / step + 2; i++) {
      const px = i * step - cam + hash(i) * step
      const py = pathTop + 4 * s + hash(i + 0.5) * (pathH - 8 * s)
      ctx.beginPath()
      ctx.ellipse(px, py, (1 + hash(i + 2) * 2) * s, (0.8 + hash(i + 3)) * s, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // back row of grass along the far edge of the path
    this.grass(ctx, cam, 1, pathTop + 1, 16 * s, 5, time, ['#6aa93b', '#79b847', '#5c9a32'])
  }

  private drawTrees(ctx: CanvasRenderingContext2D, L: Layer, cam: number, groundAt: (screenX: number) => number) {
    const lx = cam * L.parallax
    const margin = 400
    const firstSlot = Math.floor((lx - margin) / L.spacing)
    const lastSlot = Math.ceil((lx + this.vw + margin) / L.spacing)
    for (let i = firstSlot; i <= lastSlot; i++) {
      // leave some gaps so it doesn't look like a fence
      if (hash(i + L.seed) < 0.35) continue
      const spr = L.sprites[Math.floor(hash(i * 1.7 + L.seed) * L.sprites.length)]
      const k = 1 - L.scaleVar / 2 + hash(i * 2.3 + L.seed) * L.scaleVar
      const w = spr.width * k
      const h = spr.height * k
      const x = i * L.spacing + hash(i * 3.1 + L.seed) * L.spacing * 0.8 - lx
      if (x + w < -50 || x - w > this.vw + 50) continue
      const base = groundAt(x)
      ctx.drawImage(spr, x - w / 2, base - h + 4, w, h)
    }
  }

  private grass(ctx: CanvasRenderingContext2D, cam: number, parallax: number, baseY: number, height: number, spacing: number, time: number, colors: string[]) {
    const lx = cam * parallax
    const first = Math.floor(lx / spacing) - 2
    const count = Math.ceil(this.vw / spacing) + 4
    ctx.lineCap = 'round'
    for (let c = 0; c < colors.length; c++) {
      ctx.strokeStyle = colors[c]
      ctx.lineWidth = Math.max(1.2, height / 10)
      ctx.beginPath()
      for (let i = first; i < first + count; i++) {
        if (Math.floor(hash(i * 0.37) * colors.length) !== c) continue
        const x = i * spacing - lx + hash(i) * spacing
        const hgt = height * (0.5 + hash(i + 9) * 0.8)
        const sway = Math.sin(time * 1.6 + i * 0.35) * hgt * 0.18 + hgt * 0.1
        ctx.moveTo(x, baseY)
        ctx.quadraticCurveTo(x + sway * 0.3, baseY - hgt * 0.6, x + sway, baseY - hgt)
      }
      ctx.stroke()
    }
  }

  /** things in front of the characters: tall grass at the very bottom and falling petals */
  drawFront(ctx: CanvasRenderingContext2D, cam: number, time: number, dt: number) {
    const { vh } = this
    const s = vh / 800
    const camStep = Math.abs(cam - this.lastCam) < 400 ? cam - this.lastCam : 0
    this.lastCam = cam
    this.grass(ctx, cam, 1.25, vh + 4, 46 * s, 7, time, ['#3f7a25', '#4c8a2d', '#5c9c36', '#356b1f'])
    // petals
    ctx.fillStyle = '#f7c3d6'
    for (const p of this.petals) {
      p.x += p.vx * dt + Math.sin(time * 2 + p.rot) * 0.3 - camStep * 0.9
      p.y += p.vy * dt
      p.rot += p.vr * dt
      if (p.x < -20 || p.x > this.vw + 40 || p.y > vh + 20) Object.assign(p, this.newPetal(false))
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.beginPath()
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
}
