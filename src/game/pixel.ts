/**
 * Turns a small canvas into "real" retro pixels: every pixel is snapped to a
 * 32 colour palette (ENDESGA 32, plus a few sky and sakura colours), optionally with 4x4 ordered dithering like
 * the old 16-bit consoles. Alpha becomes either fully on or fully off.
 */

const HEX = [
  'be4a2f', 'd77643', 'ead4aa', 'e4a672', 'b86f50', '733e39', '3e2731', 'a22633',
  'e43b44', 'f77622', 'feae34', 'fee761', '63c74d', '3e8948', '265c42', '193c3e',
  '124e89', '0099db', '2ce8f5', 'ffffff', 'c0cbdc', '8b9bb4', '5a6988', '3a4466',
  '262b44', '181425', 'ff0044', '68386c', 'b55088', 'f6757a', 'e8b796', 'c28569',
  // extra: sky blues, hazy mountain blue and sakura pinks for the daylight scene
  '4a9fe6', '86c6f2', 'c6e6f7', '7f97c6', 'f2a2c4', 'fbd2e3'
]
export const PALETTE: [number, number, number][] = HEX.map((h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)])
export const P = Object.fromEntries(HEX.map((h, i) => [i, '#' + h])) as Record<number, string>

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5)

// nearest palette colour for every 15-bit rgb value, filled lazily
const cache = new Int16Array(32768).fill(-1)
function nearest(r: number, g: number, b: number) {
  const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
  let idx = cache[key]
  if (idx >= 0) return idx
  let best = 0
  let bd = Infinity
  for (let i = 0; i < PALETTE.length; i++) {
    const [pr, pg, pb] = PALETTE[i]
    // weighted distance, roughly how eyes see it
    const d = (pr - r) ** 2 * 0.3 + (pg - g) ** 2 * 0.59 + (pb - b) ** 2 * 0.11
    if (d < bd) {
      bd = d
      best = i
    }
  }
  cache[key] = best
  return best
}

export function pixelate(ctx: CanvasRenderingContext2D, w: number, h: number, dither: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (d[i + 3] < 110) {
        d[i + 3] = 0
        continue
      }
      const off = dither ? BAYER[((y & 3) << 2) | (x & 3)] * dither : 0
      const r = Math.min(255, Math.max(0, d[i] + off))
      const g = Math.min(255, Math.max(0, d[i + 1] + off))
      const b = Math.min(255, Math.max(0, d[i + 2] + off))
      const c = PALETTE[nearest(r, g, b)]
      d[i] = c[0]
      d[i + 1] = c[1]
      d[i + 2] = c[2]
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}
