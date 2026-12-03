/**
 * The site is built on top of one big set of energy wires.
 * The "Hi! my name is Zhan" box on the first screen is the generator: every pulse starts there
 * and travels outwards through the wires under the whole page. The cracks around the site are
 * just holes in the wall where you can see those same wires and the same pulses passing by.
 *
 * Everything here is in document coordinates (px from the top-left of the page).
 */

export const ENERGY = {
  period: 2.8, // seconds between pulses
  nearSpeed: 430, // px/s close to the generator (what you see on the first screen)
  farSpeed: 1000, // px/s further away, so the energy reaches the footer in a sane time
  nearRadius: 1200, // where the pulse speeds up
  pathFactor: 1.12 // wires zig-zag, so the way along them is a bit longer than a straight line
}

export const energy = {
  /** performance.now() when the first pulse left the generator */
  start: performance.now() + 1450,
  /** the generator box, document coordinates */
  box: null as null | { L: number; T: number; R: number; B: number },
  /** one lattice point of the hexagon grid, document coordinates (so every crack lines up with the hero) */
  anchor: { x: 0, y: 0 },
  /** hexagon size (smaller on phones) */
  scale: 1,
  /** bumps when the generator moves (resize), so cracks know to rebuild */
  version: 0
}

/** seconds since the first pulse left the generator (negative = not yet) */
export function energyTime(now = performance.now()) {
  return (now - energy.start) / 1000
}

/** distance along the wires from the generator to a point of the page */
export function wireDistance(x: number, y: number) {
  const b = energy.box ?? { L: window.innerWidth / 2 - 250, T: 150, R: window.innerWidth / 2 + 250, B: 450 }
  const dx = Math.max(b.L - x, 0, x - b.R)
  const dy = Math.max(b.T - y, 0, y - b.B)
  return Math.hypot(dx, dy) * ENERGY.pathFactor
}

/** seconds a pulse needs to travel distance d */
export function arrival(d: number) {
  const { nearSpeed, farSpeed, nearRadius } = ENERGY
  return d < nearRadius ? d / nearSpeed : nearRadius / nearSpeed + (d - nearRadius) / farSpeed
}

/** how fast the pulse is moving at distance d */
export function speedAt(d: number) {
  return d < ENERGY.nearRadius ? ENERGY.nearSpeed : ENERGY.farSpeed
}
