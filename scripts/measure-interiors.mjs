#!/usr/bin/env node
/**
 * The small map inside a flat's interior 360°s (2026-12-03): the flat cut from its
 * floor's plan, and where each room's panorama was taken on it.
 *
 *   node scripts/measure-interiors.mjs
 *
 * For every assets/interiors/<code>-rooms.svg (a circle per room, its id the room's
 * panorama, drawn on the floor's plan named by its data-floor), reads the flat's outline
 * (assets/interiors/<code>.svg, the client's unit drawing on the same plan), cuts the
 * plan round it (assets/interiors/<floor>.jpeg) and measures each circle's place in that
 * cut. Nothing is typed.
 *
 * Writes src/ui/interior-<code>.webp (the cut, small) and src/ui/interior-keys.json:
 * per flat, how tall the cut is against its width, and each room's place, as shares of
 * the cut's width (down as across). project/data/ holds only the engine's own collections.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const root = path.join(import.meta.dirname, '..')
const IN = path.join(root, 'assets', 'interiors')
const OUT = path.join(root, 'src', 'ui')
/** Room round the flat's outline, as a share of the outline's larger side. */
const ROOM = 0.06
/** The cut's picture, in pixels across its longer side: twice what it is shown at. */
const MINI = 520

const share = (v, of) => Math.round((v / of) * 1e5) / 1e5
const keys = {}
for (const file of readdirSync(IN).filter((name) => name.endsWith('-rooms.svg')).sort()) {
  const code = file.replace(/-rooms\.svg$/, '')
  const rooms = readFileSync(path.join(IN, file), 'utf8')
  const floor = /data-floor="([^"]+)"/.exec(rooms)?.[1]
  if (!floor) throw new Error(`${file} names no data-floor.`)
  const outline = readFileSync(path.join(IN, `${code}.svg`), 'utf8')
  const d = / d="([^"]+)"/.exec(outline)?.[1] ?? ''
  const points = [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])])
  if (points.length < 3) throw new Error(`${code}.svg has no outline.`)
  const picture = path.join(IN, `${floor}.jpeg`)
  const { width, height } = await sharp(picture).metadata()
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
  const pad = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * ROOM
  const left = Math.max(0, Math.floor(Math.min(...xs) - pad))
  const top = Math.max(0, Math.floor(Math.min(...ys) - pad))
  const cutW = Math.min(width, Math.ceil(Math.max(...xs) + pad)) - left
  const cutH = Math.min(height, Math.ceil(Math.max(...ys) + pad)) - top
  const scale = MINI / Math.max(cutW, cutH)
  await sharp(picture)
    .extract({ left, top, width: cutW, height: cutH })
    .resize(Math.round(cutW * scale), Math.round(cutH * scale))
    .webp({ quality: 80 })
    .toFile(path.join(OUT, `interior-${code}.webp`))
  const spots = {}
  for (const m of rooms.matchAll(/<circle id="([^"]+)" cx="([\d.]+)" cy="([\d.]+)"/g)) {
    spots[m[1]] = { x: share(Number(m[2]) - left, cutW), y: share(Number(m[3]) - top, cutW) }
  }
  keys[code] = { tall: share(cutH, cutW), rooms: spots }
  console.log(`  ${code}: ${Object.keys(spots).length} rooms, the flat cut ${cutW} x ${cutH} from ${floor}`)
}
writeFileSync(path.join(OUT, 'interior-keys.json'), `${JSON.stringify(keys, null, 2)}\n`)
