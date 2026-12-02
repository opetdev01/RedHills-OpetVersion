#!/usr/bin/env node
/**
 * Where each 360° panorama stands, seen from straight above, and the small map shown
 * inside a panorama (the user, 2026-12-02: "mini map gowa kol 360 … feha radar").
 *
 *   node scripts/measure-panorama-key.mjs
 *
 * Reads the render team's key and top view (assets/panorama-key/, from
 * Renders/PanoramasUpdate02-12): the same picture of the site from above, the key with
 * a numbered disc where each panorama was taken. What differs between the two is the
 * discs, so each disc is found there, its middle measured; nothing is typed.
 *
 * Which disc is which number is read by eye, once, from the key (left to right, below):
 * a number in a picture is not something this script reads. A re-delivered key with
 * the discs in another order needs that line read again.
 *
 * Writes src/ui/panorama-key.json (each panorama's place on the top view, and the part
 * of it the small map shows, as shares of the top view's width) and src/ui/panorama-minimap.webp (that part,
 * small: the map inside a panorama is a few centimetres across). project/data/ holds
 * only the engine's own collections.
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = path.join(import.meta.dirname, '..')
const KEY = path.join(root, 'assets', 'panorama-key', 'PanoKey.jpg')
const TOP = path.join(root, 'assets', 'panorama-key', 'TopView.jpg')
const OUT = path.join(root, 'src', 'ui', 'panorama-key.json')
const MINI = path.join(root, 'src', 'ui', 'panorama-minimap.webp')

/** The discs' numbers, left to right on the key, as read by eye (2026-12-02). */
const LEFT_TO_RIGHT = ['07', '06', '05', '02', '01', '03', '04']
/** Read at half size: plenty to find a disc's middle. */
const STEP = 2
/** How far a pixel of the key must differ from the top view to be part of a disc. */
const DIFFERS = 60
/** The part of the top view the small map shows: round the panoramas, this much wider than they spread, so the site shows round them. */
const ROOM = 1.6
/** The small map's picture, square, in pixels: twice what it is shown at, for a sharp screen. */
const MINI_SIZE = 640

const read = async (file) => sharp(file).resize({ width: Math.round((await sharp(file).metadata()).width / STEP) }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const [key, top] = await Promise.all([read(KEY), read(TOP)])
const { width, height } = key.info
if (top.info.width !== width || top.info.height !== height) throw new Error('The key and the top view are not the same picture size.')

const on = new Uint8Array(width * height)
for (let i = 0; i < width * height; i++) {
  const d = Math.max(...[0, 1, 2].map((c) => Math.abs(key.data[i * 3 + c] - top.data[i * 3 + c])))
  on[i] = d > DIFFERS ? 1 : 0
}

// Each disc: a patch of differing pixels, gathered by flood fill; small specks are noise.
const seen = new Uint8Array(width * height)
const discs = []
for (let start = 0; start < on.length; start++) {
  if (!on[start] || seen[start]) continue
  const stack = [start]
  seen[start] = 1
  let n = 0, sx = 0, sy = 0
  while (stack.length) {
    const at = stack.pop()
    const x = at % width, y = (at - x) / width
    n++; sx += x; sy += y
    for (const next of [at - 1, at + 1, at - width, at + width]) {
      if (next < 0 || next >= on.length || seen[next] || !on[next]) continue
      if (Math.abs((next % width) - x) > 1) continue
      seen[next] = 1
      stack.push(next)
    }
  }
  if (n * STEP * STEP > 2000) discs.push({ x: (sx / n) * STEP, y: (sy / n) * STEP, n })
}
// The largest are the discs; a stray patch is left out.
discs.sort((a, b) => b.n - a.n)
const found = discs.slice(0, LEFT_TO_RIGHT.length).sort((a, b) => a.x - b.x)
if (found.length !== LEFT_TO_RIGHT.length) throw new Error(`Found ${found.length} discs on the key, not ${LEFT_TO_RIGHT.length}.`)

const fullW = width * STEP, fullH = height * STEP
/* As shares of the top view's width (both across and down), so a distance reads alike both ways and no picture size is written down. */
const share = (v) => Math.round((v / fullW) * 1e5) / 1e5
const spots = Object.fromEntries(found.map((d, i) => [`${LEFT_TO_RIGHT[i]}panorama`, { x: share(d.x), y: share(d.y) }]))
const xs = found.map((d) => d.x), ys = found.map((d) => d.y)
const size = Math.min(fullW, fullH, Math.round(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * ROOM))
const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
const crop = {
  x: Math.round(Math.min(fullW - size, Math.max(0, cx - size / 2))),
  y: Math.round(Math.min(fullH - size, Math.max(0, cy - size / 2))),
  size,
}

await sharp(TOP).extract({ left: crop.x, top: crop.y, width: crop.size, height: crop.size }).resize(MINI_SIZE, MINI_SIZE).webp({ quality: 78 }).toFile(MINI)
writeFileSync(OUT, `${JSON.stringify({ crop: { x: share(crop.x), y: share(crop.y), size: share(crop.size) }, spots }, null, 2)}\n`)
for (const [id, at] of Object.entries(spots)) console.log(`  ${id}: ${at.x}, ${at.y} of the width`)
console.log(`  the small map: ${crop.size} px square from ${crop.x}, ${crop.y}, written at ${MINI_SIZE} px`)
