#!/usr/bin/env node
/**
 * Where each 360° panorama stands, seen from straight above (the user, 2026-12-01:
 * spots inside a panorama that walk to the others).
 *
 *   node scripts/measure-panorama-key.mjs
 *
 * Reads the render team's key (assets/panorama-key/PanoKey.jpg, from
 * Renders/Panoramas: the site from above, a white disc with a purple number where
 * each panorama was taken) and finds each disc by its purple number. The key is
 * top-down, so the directions and distances between panoramas read true on it, as
 * they do not on the slanted masterplan views.
 *
 * Which disc is which panorama is not read from its digits: the discs are matched
 * to the panorama marks `npm run layers` measured on masterplan view 1
 * (layer-assets.json), as the arrangement that lays one over the other best by a
 * move, a turn and a scale. Nothing is typed; a re-delivered key is taken by
 * running this again. Writes src/ui/panorama-key.json, beside the walk that reads it
 * (project/data/ holds only the engine's own collections).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = path.join(import.meta.dirname, '..')
const KEY = path.join(root, 'assets', 'panorama-key', 'PanoKey.jpg')
const OUT = path.join(root, 'src', 'ui', 'panorama-key.json')

/** The numbers' purple: strongly blue, little green. */
const purple = (r, g, b) => b > 150 && g < 90 && r < 170 && b - g > 90
/** Digits of one number lie this close together (a share of the key's width). */
const SAME_NUMBER = 0.02

const { data, info } = await sharp(KEY).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const { width, height } = info
const on = new Uint8Array(width * height)
for (let i = 0; i < width * height; i++) on[i] = purple(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) ? 1 : 0

// Each glyph: a patch of purple, gathered by flood fill.
const seen = new Uint8Array(width * height)
const glyphs = []
for (let start = 0; start < on.length; start++) {
  if (!on[start] || seen[start]) continue
  const stack = [start]
  seen[start] = 1
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, count = 0
  while (stack.length) {
    const at = stack.pop()
    const x = at % width, y = (at - x) / width
    count++
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y)
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const n = ny * width + nx
        if (on[n] && !seen[n]) {
          seen[n] = 1
          stack.push(n)
        }
      }
  }
  glyphs.push({ minX, maxX, minY, maxY, count })
}

// Glyphs of a real size, then those of one number joined.
const tall = Math.max(...glyphs.map((g) => g.maxY - g.minY))
const digits = glyphs.filter((g) => g.maxY - g.minY >= tall * 0.7 && g.count >= 8)
const numbers = []
for (const g of digits) {
  const near = numbers.find((n) => Math.abs((n.minX + n.maxX) / 2 - (g.minX + g.maxX) / 2) < width * SAME_NUMBER && Math.abs((n.minY + n.maxY) / 2 - (g.minY + g.maxY) / 2) < width * SAME_NUMBER)
  if (near) Object.assign(near, { minX: Math.min(near.minX, g.minX), maxX: Math.max(near.maxX, g.maxX), minY: Math.min(near.minY, g.minY), maxY: Math.max(near.maxY, g.maxY) })
  else numbers.push({ ...g })
}
const discs = numbers.map((n) => ({ x: (n.minX + n.maxX) / 2, y: (n.minY + n.maxY) / 2 }))

// The panoramas as measured on masterplan view 1.
const layers = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'layer-assets.json'), 'utf8'))
let marks
const look = (o) => {
  if (!o || typeof o !== 'object' || marks) return
  if (o.layer === 'panorama-spots-mp01' && Array.isArray(o.spots)) marks = o.spots
  else for (const v of Object.values(o)) look(v)
}
look(layers)
if (!marks) throw new Error('panorama-spots-mp01 is not measured: run npm run layers')
if (discs.length !== marks.length) {
  console.error(`The key shows ${discs.length} numbered discs; masterplan view 1 marks ${marks.length} panoramas. Nothing was written.`)
  process.exit(1)
}

/** How badly `a` laid over `b` (same order) fits by the best move, turn and scale. */
function misfit(a, b) {
  const n = a.length
  const ca = a.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 })
  const cb = b.reduce((s, p) => ({ x: s.x + p.x / n, y: s.y + p.y / n }), { x: 0, y: 0 })
  let sxx = 0, sxy = 0, na = 0, nb = 0
  for (let i = 0; i < n; i++) {
    const ax = a[i].x - ca.x, ay = a[i].y - ca.y, bx = b[i].x - cb.x, by = b[i].y - cb.y
    sxx += ax * bx + ay * by
    sxy += ax * by - ay * bx
    na += ax * ax + ay * ay
    nb += bx * bx + by * by
  }
  // Both scaled to one size: what is left after the best turn.
  return 1 - Math.hypot(sxx, sxy) / Math.sqrt(na * nb)
}

function* orders(items) {
  if (items.length <= 1) return yield items
  for (let i = 0; i < items.length; i++) for (const rest of orders([...items.slice(0, i), ...items.slice(i + 1)])) yield [items[i], ...rest]
}
let best
for (const order of orders(discs.map((_, i) => i))) {
  const score = misfit(order.map((i) => discs[i]), marks)
  if (!best || score < best.score) best = { score, order }
}

const spots = Object.fromEntries(marks.map((mark, i) => {
  const disc = discs[best.order[i]]
  return [mark.id, { x: Math.round(disc.x * 10) / 10, y: Math.round(disc.y * 10) / 10 }]
}))
writeFileSync(OUT, JSON.stringify({ width, height, spots }, null, 2) + '\n', 'utf8')
console.log(`panorama key: ${discs.length} panoramas placed (misfit ${best.score.toFixed(3)})`)
for (const [id, at] of Object.entries(spots)) console.log(`  ${id}  ${at.x}, ${at.y}`)
