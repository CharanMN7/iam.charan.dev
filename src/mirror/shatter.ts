/**
 * How the mirror breaks: three arrangements, each for a wide and a tall screen.
 * Units are metres. He sits at the origin, about 1.36 high; the camera looks
 * from +z. Everything here is numbers, so a still and the live scene agree.
 */
import type { Composition } from '../data/versions'

export type P2 = [number, number]
export type P3 = [number, number, number]

export interface Piece {
  /** Outline around its own centre, counter-clockwise. */
  poly: P2[]
  at: P3
  /** Tilt: x, y, z in radians. */
  turn: P3
  /** Which version it shows; null reflects the room. */
  v: string | null
  /** The piece that stands for the version: it takes the click and the flight. */
  main?: boolean
}
export interface Shape {
  pieces: Piece[]
  slivers: { at: P3; turn: P3; size: number; kind: number }[]
  /** What must fit on screen at z = 0: half width, half height, centre height. */
  frame: { w: number; h: number; y: number }
  back?: boolean
  /** Wires the glass hangs from. */
  wires: [P3, P3][]
  /** Height of the picture behind each piece. */
  world: number
}

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const RAD = Math.PI / 180
/** Keep loose glass inside the frame, away from the words. */
const inside = (s: Shape): Shape => ({ ...s, pieces: s.pieces.filter(p => p.main || p.at[0] > 0.45 || p.at[1] < s.frame.y + s.frame.h * 0.80), slivers: s.slivers.filter(x => { const k = 7 / (7 - x.at[2]); return Math.abs(1.02 + (x.at[1] - 1.02) * k - s.frame.y) < s.frame.h * 0.94 && Math.abs(x.at[0] * k) < s.frame.w * 0.98 }) })
const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
const centre = (p: P2[]): P2 => {
  const k = area(p) * 6
  let x = 0, y = 0
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c })
  return [x / k, y / k]
}
/** Take a cell out of the pane: centre it, and shrink it a touch so cracks show. */
const cut = (p: P2[], gap: number): { poly: P2[]; c: P2 } => {
  if (area(p) < 0) p = [...p].reverse()
  const c = centre(p)
  return { c, poly: p.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1; return [dx * (1 - gap / l), dy * (1 - gap / l)] as P2 }) }
}
/** A crack is almost straight: bend a segment with one or two points. */
const crack = (a: P2, b: P2, r: () => number, bow = 0.035): P2[] => {
  const n: P2 = [-(b[1] - a[1]), b[0] - a[0]]
  const t = 0.3 + r() * 0.4, k = (r() - 0.5) * 2 * bow
  return [a, [a[0] + (b[0] - a[0]) * t + n[0] * k, a[1] + (b[1] - a[1]) * t + n[1] * k]]
}

export function shatter(kind: Composition, tall: boolean, ids: string[]): Shape {
  return inside(kind === 'circle' ? circle(tall, ids) : kind === 'pane' ? pane(tall, ids) : burst(tall, ids))
}

/** Loose glass in the air. */
function dust(r: () => number, n: number, spot: () => P3) {
  return Array.from({ length: n }, () => ({ at: spot(), turn: [r() * 6.3, r() * 6.3, r() * 6.3] as P3, size: 0.018 + 0.075 * r() ** 3, kind: Math.floor(r() * 4) }))
}

/** The moment of breaking, stopped: cracks run out from him and the pieces have just come apart. */
function burst(tall: boolean, ids: string[]): Shape {
  const r = random(tall ? 23 : 11)
  const c: P2 = [0, 0.92]
  const ax = tall ? 0.74 : 1.42, ay = tall ? 1.44 : 0.98
  // Ten cracks open nine sectors and leave the space under him free.
  const edges = tall ? [-62, -24, 12, 40, 68, 112, 140, 168, 204, 242] : [-50, -21, 7, 35, 66, 114, 145, 173, 201, 230]
  const at = (deg: number, k: number): P2 => [c[0] + Math.cos(deg * RAD) * ax * k, c[1] + Math.sin(deg * RAD) * ay * k]
  const lines = edges.map(e => [0.56, 0.86, 1.70, 1.96].map((k, i) => at(e + (r() - 0.5) * (i ? 5 : 9), k * (0.94 + r() * 0.12))))
  // Going round from the right: which version sits where.
  const order = [5, 1, 3, 0, 8, 2, 6, 4, 7]
  const pieces: Piece[] = []
  const put = (poly: P2[], v: string | null, main: boolean, out: number, z: number, tilt: number) => {
    const k = cut(poly, main ? 0.012 : 0.010)
    const dx = k.c[0] - c[0], dy = k.c[1] - c[1]
    pieces.push({ poly: k.poly, v, main, at: [c[0] + dx * out, c[1] + dy * out, z], turn: [(-dy * 0.10 + (r() - 0.5) * 0.15) * tilt, (dx * 0.11 + (r() - 0.5) * 0.18) * tilt, (r() - 0.5) * 0.10 * tilt] })
  }
  for (let s = 0; s < 9; s++) {
    const [a, b] = [lines[s], lines[s + 1]], v = ids[order[s]]
    const span = edges[s + 1] - edges[s]
    const mid = (k: number, off: number) => at((edges[s] + edges[s + 1]) / 2 + off * span, k)
    // The big piece: a point towards him, widening out to a jagged far end.
    const tip = mid(0.60, (r() - 0.5) * 0.35), spike = mid(1.94 + r() * 0.16, (r() - 0.5) * 0.7), notch = r() > 0.5
    const far = notch ? [spike, mid(1.66, (r() - 0.5) * 0.3)] : [spike]
    const ends = far.sort((p, q) => Math.atan2(p[1] - c[1], p[0] - c[0]) - Math.atan2(q[1] - c[1], q[0] - c[0]))
    if (Math.abs(edges[s] + span / 2) > 170) ends.reverse()
    put([tip, ...crack(at(edges[s] + span * 0.16, 0.98), a[2], r), a[2], ...ends, ...crack(b[2], at(edges[s + 1] - span * 0.10, 0.92), r)], v, true, 1.03, -0.15 + r() * 0.35, 1.25)
    // What came off beside it: a chip near him, and a slab further out.
    if (r() > 0.35) put([a[0], mid(0.60, -0.30), mid(0.90, -0.42), a[1]], v, false, 1.0, 0.15 + r() * 0.45, 3)
    const free = tall || s !== 5 // the name is written there
    if (r() > 0.30 && free) put([mid(1.98, -0.38), mid(2.20, -0.10 - r() * 0.2), mid(2.02, 0.42), mid(1.90, 0.25)], r() > 0.4 && order[s] !== 8 ? v : null, false, 1.08, -0.3 + r() * 0.8, 2)
  }
  // Needles along the cracks: long, thin and sharp.
  for (const e of edges) for (let i = 0; i < 2; i++) {
    const k = 0.72 + r() * 0.7, l = 0.35 + r() * 0.55, w = 1.6 + r() * 2.2, o = (r() - 0.5) * 5
    put([at(e + o, k), at(e + o + w, k + l * (0.35 + r() * 0.3)), at(e + o + (r() - 0.5) * 2, k + l)], null, false, 1.02, 0.1 + r() * 0.7, 2.6)
  }
  return {
    pieces,
    slivers: dust(r, tall ? 60 : 110, () => { const t = r() * 6.283, k = 0.7 + r() * 1.5; return [c[0] + Math.cos(t) * ax * k, c[1] + Math.sin(t) * ay * k, -1.4 + r() * 2.4] }),
    frame: tall ? { w: 1.44, h: 2.74, y: 0.92 } : { w: 2.86, h: 1.78, y: 0.96 },
    wires: [], world: tall ? 1.02 : 1.28,
  }
}

/** Long pieces hang on wires in a ring, and he sits inside it. */
function circle(tall: boolean, ids: string[]): Shape {
  const r = random(tall ? 71 : 47)
  // x, height of the middle, z, width, length
  const spots: [number, number, number, number, number][] = tall
    ? [[0, 2.62, -1.0, 0.92, 1.35], [-0.80, 2.30, -0.7, 0.62, 1.50], [0.82, 2.38, -0.7, 0.62, 1.42], [-1.02, 1.02, -0.2, 0.52, 1.30], [1.04, 1.10, -0.2, 0.52, 1.34], [-0.60, 1.10, -1.6, 0.56, 1.30], [0.62, 1.14, -1.6, 0.56, 1.24], [-0.74, -0.28, 0.35, 0.60, 0.98], [0.76, -0.24, 0.35, 0.60, 1.02]]
    : [[0.05, 2.22, -2.7, 0.98, 1.26], [-0.98, 1.70, -2.5, 0.74, 2.10], [1.12, 1.58, -2.5, 0.80, 2.30], [-1.92, 1.36, -1.5, 0.78, 2.00], [2.02, 1.52, -1.5, 0.72, 2.36], [-2.42, 1.22, 0.0, 0.76, 2.24], [2.46, 1.06, 0.0, 0.80, 1.96], [-2.30, 0.98, 1.9, 0.72, 1.86], [2.28, 1.10, 1.9, 0.70, 2.04]]
  const order = [8, 0, 1, 6, 2, 3, 4, 7, 5]
  const pieces: Piece[] = []
  const wires: [P3, P3][] = []
  spots.forEach(([x, y, z, w, h], i) => {
    const s = () => (r() - 0.5)
    // A long break: a slanted top, sides that run nearly straight, and a sharp end that is never in the middle.
    const m = r() > 0.5 ? 1 : -1, tip = 0.10 + r() * 0.30
    let p: P2[] = [
      [-w * 0.50, h * (0.24 + r() * 0.12)], [-w * (0.10 + r() * 0.30), h * 0.50], [w * (0.30 + r() * 0.16), h * (0.30 + r() * 0.16)],
      [w * 0.50, -h * (0.02 + r() * 0.16)], [w * (tip + 0.05), -h * (0.30 + r() * 0.04)], [w * tip, -h * 0.5], [-w * (0.22 + r() * 0.10), -h * (0.18 + r() * 0.12)],
    ]
    if (m < 0) p = p.map(([X, Y]) => [-X, Y] as P2).reverse()
    const k = cut(p, 0.004)
    const yaw = -Math.atan2(x, 2.8 - z * 0.6) * (tall ? 0.7 : 1)
    pieces.push({ poly: k.poly, at: [x + k.c[0], y + k.c[1], z], turn: [s() * 0.05, yaw, s() * 0.05], v: ids[order[i]], main: true })
    // The bit that split off beside it, still showing the same place.
    if (i > 0) {
      const q: P2[] = [[0, 0.20], [w * 0.16, 0.05 + r() * 0.1], [w * 0.10, -0.26 - r() * 0.12], [-w * 0.07, -0.05]]
      const bit = cut(q, 0.002), side = x < 0 ? 1 : -1
      pieces.push({ poly: bit.poly, at: [x + side * w * (0.44 + r() * 0.1), y - h * (0.40 + r() * 0.06), z + 0.12 + r() * 0.15], turn: [s() * 0.3, yaw + s() * 0.4, s() * 0.5], v: ids[order[i]] })
    }
    const c = Math.cos(yaw), hook = w * 0.26
    for (const d of [-hook, hook]) wires.push([[x + d * c, y + h * 0.36, z - d * Math.sin(yaw) - 0.03], [x + d * c * 0.95, y + h * 0.5 + 0.55, z - 0.03]])
  })
  return {
    pieces, wires,
    slivers: dust(r, tall ? 34 : 60, () => { const t = r() * 6.283, k = 0.8 + r() * 1.1; return [Math.cos(t) * k * (tall ? 1 : 2.3), -0.35 + r() * (tall ? 3.4 : 2.6), Math.sin(t) * k - 0.4] }),
    frame: tall ? { w: 1.42, h: 2.42, y: 1.26 } : { w: 3.02, h: 1.66, y: 1.12 },
    world: tall ? 1.22 : 1.62,
  }
}

/** One mirror, cracked and still hanging. He sits facing it, and it doesn't agree on who he is. */
function pane(tall: boolean, ids: string[]): Shape {
  const r = random(tall ? 8 : 5)
  const W = tall ? 1.30 : 2.42, H = tall ? 2.02 : 1.36, cy = tall ? 1.42 : 1.30, z = -0.9
  const hit: P2 = tall ? [0.10, 1.62] : [0.16, 1.52]
  const angles = tall ? [-88, -44, -10, 28, 68, 112, 152, 188, 226] : [-88, -36, -9, 20, 56, 100, 143, 171, 211]
  const rim = (deg: number): { p: P2; side: number } => {
    const dx = Math.cos(deg * RAD), dy = Math.sin(deg * RAD)
    const tx = dx > 0 ? (W - hit[0]) / dx : (-W - hit[0]) / dx, ty = dy > 0 ? (cy + H - hit[1]) / dy : (cy - H - hit[1]) / dy
    const t = Math.min(tx, ty)
    return { p: [hit[0] + dx * t, hit[1] + dy * t], side: tx < ty ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3 }
  }
  const corner: P2[] = [[W, cy + H], [-W, cy + H], [-W, cy - H], [W, cy - H]]
  const rays = angles.map(a => rim(a + (r() - 0.5) * 5))
  const on = (i: number, k: number): P2 => { const p = rays[i % 9].p; return [hit[0] + (p[0] - hit[0]) * k, hit[1] + (p[1] - hit[1]) * k] }
  const inner = rays.map(() => 0.16 + r() * 0.10), mid = rays.map(() => 0.40 + r() * 0.12)
  const order = [5, 1, 3, 4, 8, 0, 6, 7, 2]
  const pieces: Piece[] = []
  const put = (p: P2[], v: string | null, main: boolean, loose: number) => {
    const k = cut(p, 0.006)
    pieces.push({ poly: k.poly, at: [k.c[0], k.c[1], z + loose * r() * 0.07], turn: [(r() - 0.5) * 0.09 * (1 + loose), (r() - 0.5) * 0.10 * (1 + loose), (r() - 0.5) * 0.012 * loose], v, main })
  }
  for (let i = 0; i < 9; i++) {
    const j = (i + 1) % 9, v = ids[order[i]]
    // Round the frame from this ray to the next, taking in the corners between.
    const border: P2[] = [rays[i].p]
    for (let s = rays[i].side; s !== rays[j].side; s = (s + 1) % 4) border.push(corner[s])
    border.push(rays[j].p)
    const a1 = on(i, mid[i]), b1 = on(j, mid[j]), a0 = on(i, inner[i]), b0 = on(j, inner[j])
    put([...crack(a1, border[0], r, 0.02), ...border, ...crack(border[border.length - 1], b1, r, 0.02).slice(1), b1], v, true, 0)
    if (i !== 2 && i !== 6) put([a0, a1, ...crack(b1, b1, r).slice(0, 0), b1, b0], v, false, 1.6)
    if (r() > 0.55) put([[hit[0] + (a0[0] - hit[0]) * 0.25, hit[1] + (a0[1] - hit[1]) * 0.25], a0, b0], null, false, 3)
  }
  const y = cy + H
  return {
    pieces, back: true,
    wires: [[[-W * 0.62, y - 0.05, z - 0.04], [-W * 0.50, y + 0.8, z - 0.04]], [[W * 0.62, y - 0.05, z - 0.04], [W * 0.50, y + 0.8, z - 0.04]]],
    slivers: dust(r, tall ? 26 : 44, () => (r() > 0.45 ? [hit[0] + (r() - 0.5) * 1.1, hit[1] + (r() - 0.5) * 0.9, z + 0.1 + r() * 0.8] : [(r() - 0.5) * W * 2, -0.05 + r() * 0.05, z + 0.2 + r() * 0.6])),
    frame: tall ? { w: 1.28, h: 2.16, y: 1.26 } : { w: 2.50, h: 1.46, y: 1.14 },
    world: tall ? 1.35 : 1.70,
  }
}
