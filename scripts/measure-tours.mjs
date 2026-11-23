#!/usr/bin/env node
/**
 * Each 3D tour model, measured from its own points (2026-11-23).
 *
 *   npx map-tour <model.sog> assets/tour/<type>     (once per model)
 *   node scripts/measure-tours.mjs
 *
 * A `.sog` is a zip of a `meta.json` and pictures: each point's position split
 * over two of them (`means_l`, `means_u`, 16 bits a coordinate, stored as
 * sign(v) * ln(1 + |v|) between the meta's bounds) and its opacity in `sh0`. This reads every point back in metres (Z up, the model's own axes)
 * and keeps the opaque ones — a scan keeps faint stray points far round its
 * subject, which are not the building.
 *
 * From those it finds, and nothing here is typed:
 *
 * - **the solid part**: where most opaque points are, cut at the outermost
 *   2 % on each side, so the view frames the building and not its strays;
 * - **the ground**: the lowest dense layer of points — the street and the
 *   garden, a peak in how many points sit at each height. Below it hangs what
 *   the scan could not see, dark and fuzzy;
 *
 * It writes project/tour-extents.json, from which project/tour.ts frames each
 * model, and assets/tour/<type>/plane.json: the engine's solid ground, just
 * under the street and in the page's colour, so it is never seen but hides the
 * dark, fuzzy points hanging below. Not in
 * project/data/: the engine checks every file there against its own schemas,
 * and has none for this. Run it again whenever a model is re-delivered.
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { inflateRawSync } from 'node:zlib'
import sharp from 'sharp'

const root = path.join(import.meta.dirname, '..')
const tours = path.join(root, 'assets', 'tour')

/** Opaque enough to be the building rather than haze. */
const OPAQUE = 0.5
/** The share of points left out at each side of the solid part. */
const STRAY = 0.02
/** How many layers the height is cut into to find the ground. */
const LAYERS = 60
/** A layer is dense when it holds this share of the densest layer's points. */
const DENSE = 0.25
/** How far round the solid part the ground reaches, as a share of its size. */
const GROUND_MARGIN = 0.3
/**
 * The ground is drawn in the tour's page colour, the engine's `--tour-page`,
 * so it is never seen: it only hides what hangs below the street.
 */
const TOUR_PAGE = [0xee, 0xee, 0xee]

/** Every file in a zip, by name, through the zip's own directory at its end. */
function unzip(zip) {
  let end = zip.length - 22
  while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) throw new Error('not a zip')
  const files = {}
  let at = zip.readUInt32LE(end + 16)
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const method = zip.readUInt16LE(at + 10)
    const size = zip.readUInt32LE(at + 20)
    const nameLength = zip.readUInt16LE(at + 28)
    const local = zip.readUInt32LE(at + 42)
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength)
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const body = zip.subarray(start, start + size)
    files[name] = method === 0 ? body : inflateRawSync(body)
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
  }
  return files
}

const pixels = async (bytes) => sharp(bytes).raw().toBuffer({ resolveWithObject: true })
const metres = (v) => Math.sign(v) * (Math.exp(Math.abs(v)) - 1)
const round = (v) => Math.round(v * 100) / 100
const share = (sorted, at) => sorted[Math.floor(at * (sorted.length - 1))]
const ascending = (values) => Float64Array.from(values).sort()

async function measure(file) {
  const files = unzip(readFileSync(file))
  const meta = JSON.parse(files['meta.json'].toString('utf8'))
  const [low, high, colour] = await Promise.all(['means_l.webp', 'means_u.webp', 'sh0.webp'].map((name) => pixels(files[name])))
  const { mins, maxs } = meta.means
  const x = [], y = [], z = []
  for (let i = 0; i < meta.count; i++) {
    if (colour.data[i * colour.info.channels + 3] / 255 < OPAQUE) continue
    const at = (axis) => {
      const q = (high.data[i * high.info.channels + axis] << 8) | low.data[i * low.info.channels + axis]
      return metres(mins[axis] + (q / 65535) * (maxs[axis] - mins[axis]))
    }
    x.push(at(0))
    y.push(at(1))
    z.push(at(2))
  }
  const [xs, ys, zs] = [ascending(x), ascending(y), ascending(z)]
  const min = [share(xs, STRAY), share(ys, STRAY), share(zs, STRAY)]
  const max = [share(xs, 1 - STRAY), share(ys, 1 - STRAY), share(zs, 1 - STRAY)]

  // The ground: from the bottom up, the first dense layer, climbed to the top of its peak.
  const layer = (max[2] - min[2]) / LAYERS
  const counts = new Array(LAYERS).fill(0)
  for (const v of z) if (v >= min[2] && v < max[2]) counts[Math.floor((v - min[2]) / layer)]++
  const densest = Math.max(...counts)
  let peak = counts.findIndex((count) => count >= DENSE * densest)
  while (peak + 1 < LAYERS && counts[peak + 1] > counts[peak]) peak++
  const ground = min[2] + peak * layer
  // Where the hidden ground goes: the bottom of that dense layer, so it never covers a pool or a sunken garden.
  let bottom = peak
  while (bottom > 0 && counts[bottom - 1] >= DENSE * densest) bottom--
  const under = min[2] + (bottom - 1) * layer


  return { min: min.map(round), max: max.map(round), ground: round(ground), under: round(under) }
}

const extents = {}
for (const id of readdirSync(tours).sort()) {
  const file = path.join(tours, id, 'scene.sog')
  if (!existsSync(file)) continue
  const found = await measure(file)
  extents[id] = found
  const [x0, y0] = found.min
  const [x1, y1] = found.max
  const dx = (x1 - x0) * GROUND_MARGIN
  const dy = (y1 - y0) * GROUND_MARGIN
  const g = found.under
  const plane = { rgb: TOUR_PAGE, quads: [[[x0 - dx, y0 - dy, g], [x1 + dx, y0 - dy, g], [x1 + dx, y1 + dy, g], [x0 - dx, y1 + dy, g]].map((p) => p.map(round))] }
  writeFileSync(path.join(tours, id, 'plane.json'), `${JSON.stringify(plane)}\n`)
  console.log(`${id}: solid ${found.min.join(', ')} to ${found.max.join(', ')} m; ground at ${found.ground} m, hidden ground at ${found.under} m`)
}
writeFileSync(path.join(root, 'project', 'tour-extents.json'), `${JSON.stringify(extents, null, 2)}\n`)
