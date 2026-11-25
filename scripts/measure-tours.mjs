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

/*
 * The floors (2026-11-25, the user: each floor of the tour's building to
 * point at, named, and picked). The engine draws them from the folder's
 * floors.json: the building's outline seen from above and each floor's height.
 * The models are hollow — walls with nothing inside — and came with no floors,
 * so both are read from the points:
 *
 * - **the sides**: the walls seen from above (the points between two
 *   heights, on a grid), closed, filled, the largest piece kept — trees and
 *   railings stand apart — and the smallest rectangle round it, which gives the
 *   building's own two directions;
 * - **the outline**: the building's own shape along those directions, its
 *   facades and bays traced in square corners (`traced`);
 * - **the storey**: how far apart the windows and slabs repeat up the walls,
 *   the strongest repeat of the height profile between two storey heights;
 * - **the roof**: the densest band in the upper half of the building;
 * - **the floors**: as many as storeys fit from the ground to the roof, each
 *   an even share of that height.
 */
/** Grid cells, in metres, the walls are counted in from above. */
const CELL = 0.5
/** The walls are looked for between these heights above the ground: over the garden and the railings, under the roof. */
const WALLS_FROM = 3.5
const WALLS_TO = 11
/** A cell is wall when this many points stand in it. */
const WALL_POINTS = 3
/** Cells closed across, so a window's gap does not split a wall. */
const CLOSE_CELLS = 2
/** How far in from the walls' rectangle the facade is read for its slabs, in metres. */
const FACADE_SEARCH = 4
/** The fine grid, in metres, the building's own shape is traced on, and the points a cell needs to be wall. */
const SHAPE_CELL = 0.25
const SHAPE_POINTS = 2
/** Cells the walls are closed across (a window's gap), and opened by (a railing, a spike). */
const SHAPE_CLOSE = 4
const SHAPE_OPEN = 2
/** The shortest step the traced line keeps, in metres: a bay, never a pilaster. */
const SHAPE_LEAST_STEP = 0.75
/** How far over a floor's slab its walls are read for its shape, in metres: over the slab's own edge. */
const OVER_SLAB = 0.5
/** How far a floor's line may move to sit on the slab the facade shows, in metres. */
const SLAB_REACH = 0.5
/** The height profile's steps, in metres, for the storey and the roof. */
const PROFILE_STEP = 0.05
const ROOF_STEP = 0.25
/** The storey is looked for between these heights: any house's, never a window's or two floors'. */
const STOREY_LEAST = 2.6
const STOREY_MOST = 4.6
/** The storey is read over this much of the walls above the ground, under any roof. */
const STOREY_SPAN = 10
/** The profile's slow change, taken out before the repeat is looked for, over this many metres each side. */
const STOREY_TREND = 2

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


  const rectangle = outline(x, y, z, min, max, ground)
  const floors = storeys(x, y, z, rectangle, ground, max[2])
  /*
   * The traced shape's outer line: the engine draws each wall that faces the
   * view over the picture, with nothing to hide what stands behind, so a
   * recess's walls at the back would show over the roof. Round the shape's
   * outer corners — the facades and the bays that stand out — there is no wall
   * behind another.
   */
  const shape = (from) => hull(traced(x, y, z, rectangle, from, max[2])).map((point) => point.map(round))
  /*
   * Each floor its own shape (2026-11-25, the user: each floor drawn on its
   * floor exactly): Type C's top floor stands back from the bays below it.
   * A floor's shape is what stands from its slab up — its own walls, with the
   * floors and the roof above it, so a floor's few points are never alone —
   * and the ground floor's from over the garden, which is its footprint.
   */
  const footprint = shape(ground + WALLS_FROM)
  const levels = floors.map((floor, i) => ({ ...floor, outlines: [i === 0 ? footprint : shape(floor.z0 + OVER_SLAB)] }))
  return { min: min.map(round), max: max.map(round), ground: round(ground), under: round(under), floors: floors.length, footprint, levels }
}

/** The convex hull of points, anticlockwise. */
function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower = []
  const upper = []
  for (const p of sorted) {
    while (lower.length >= 2 && turn(lower.at(-2), lower.at(-1), p) <= 0) lower.pop()
    lower.push(p)
  }
  for (const p of sorted.reverse()) {
    while (upper.length >= 2 && turn(upper.at(-2), upper.at(-1), p) <= 0) upper.pop()
    upper.push(p)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}

/** The smallest rectangle round a convex hull, one side along one of its edges; anticlockwise. */
function smallestRectangle(points) {
  let best
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i]
    const [bx, by] = points[(i + 1) % points.length]
    const length = Math.hypot(bx - ax, by - ay)
    if (!length) continue
    const [ux, uy] = [(bx - ax) / length, (by - ay) / length]
    let [s0, s1, t0, t1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const [px, py] of points) {
      const s = px * ux + py * uy
      const t = -px * uy + py * ux
      ;[s0, s1, t0, t1] = [Math.min(s0, s), Math.max(s1, s), Math.min(t0, t), Math.max(t1, t)]
    }
    const area = (s1 - s0) * (t1 - t0)
    if (!best || area < best.area) best = { area, ux, uy, s0, s1, t0, t1 }
  }
  const { ux, uy, s0, s1, t0, t1 } = best
  const at = (s, t) => [round(s * ux - t * uy), round(s * uy + t * ux)]
  return [at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1)]
}

/** The building's outline from above: its walls on a grid, closed, filled, the largest piece, and the rectangle round it. */
function outline(x, y, z, min, max, ground) {
  const [x0, y0] = [min[0] - 5, min[1] - 5]
  const width = Math.ceil((max[0] - min[0] + 10) / CELL)
  const height = Math.ceil((max[1] - min[1] + 10) / CELL)
  const count = new Uint16Array(width * height)
  for (let i = 0; i < z.length; i++) {
    if (z[i] < ground + WALLS_FROM || z[i] > ground + WALLS_TO) continue
    const [gx, gy] = [Math.floor((x[i] - x0) / CELL), Math.floor((y[i] - y0) / CELL)]
    if (gx >= 0 && gy >= 0 && gx < width && gy < height) count[gy * width + gx]++
  }
  const inGrid = (gx, gy) => gx >= 0 && gy >= 0 && gx < width && gy < height
  const grow = (cells, keep) => {
    const next = new Uint8Array(width * height)
    for (let gy = 0; gy < height; gy++)
      for (let gx = 0; gx < width; gx++) {
        let any = !keep
        for (let dy = -CLOSE_CELLS; dy <= CLOSE_CELLS; dy++)
          for (let dx = -CLOSE_CELLS; dx <= CLOSE_CELLS; dx++) {
            const on = inGrid(gx + dx, gy + dy) && cells[(gy + dy) * width + gx + dx] === 1
            if (keep && on) any = true
            if (!keep && !on) any = false
          }
        next[gy * width + gx] = any ? 1 : 0
      }
    return next
  }
  // Closed: grown, then shrunk back.
  const walls = grow(grow(count.map((n) => (n >= WALL_POINTS ? 1 : 0)), true), false)
  // Filled: whatever the outside cannot reach is inside.
  const outside = new Uint8Array(width * height)
  const todo = []
  for (let gx = 0; gx < width; gx++) todo.push(gx, (height - 1) * width + gx)
  for (let gy = 0; gy < height; gy++) todo.push(gy * width, gy * width + width - 1)
  while (todo.length) {
    const k = todo.pop()
    if (outside[k] || walls[k]) continue
    outside[k] = 1
    const [gx, gy] = [k % width, Math.floor(k / width)]
    if (gx > 0) todo.push(k - 1)
    if (gx < width - 1) todo.push(k + 1)
    if (gy > 0) todo.push(k - width)
    if (gy < height - 1) todo.push(k + width)
  }
  // The largest piece.
  const piece = new Int32Array(width * height)
  let [largest, largestSize, pieces] = [0, 0, 0]
  for (let k = 0; k < width * height; k++) {
    if (outside[k] || piece[k]) continue
    pieces++
    let size = 0
    const stack = [k]
    piece[k] = pieces
    while (stack.length) {
      const q = stack.pop()
      size++
      const [gx, gy] = [q % width, Math.floor(q / width)]
      for (const [nx, ny] of [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]]) {
        const r = ny * width + nx
        if (inGrid(nx, ny) && !outside[r] && !piece[r]) {
          piece[r] = pieces
          stack.push(r)
        }
      }
    }
    if (size > largestSize) [largest, largestSize] = [pieces, size]
  }
  const corners = []
  for (let k = 0; k < width * height; k++) {
    if (piece[k] !== largest) continue
    const [gx, gy] = [k % width, Math.floor(k / width)]
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) corners.push([x0 + (gx + a) * CELL, y0 + (gy + b) * CELL])
  }
  return smallestRectangle(hull(corners))
}

/**
 * The building's own shape seen from above (2026-11-25, the user: each floor
 * drawn on the building exactly, as the masterplan's buildings are, not a box).
 * The walls between two heights, on a fine grid along the building's own sides
 * (the rectangle's), closed across windows, the largest piece kept (trees and
 * cars stand apart); then the envelope of what stands there, a cell being
 * inside when walls stand on both sides of it along its row and its column —
 * the walls of a hollow model need not close for that. Traced round as a line
 * of square corners, and every step shorter than a bay's smallest given up, so
 * the line follows the facades and their bays and nothing smaller.
 * Anticlockwise, in the model's metres.
 */
function traced(x, y, z, rectangle, from, to) {
  const [a, b] = rectangle
  const along = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [ux, uy] = [(b[0] - a[0]) / along, (b[1] - a[1]) / along]
  const points = []
  for (let i = 0; i < z.length; i++) {
    if (z[i] < from || z[i] > to) continue
    points.push([x[i] * ux + y[i] * uy, -x[i] * uy + y[i] * ux])
  }
  const pad = SHAPE_CLOSE + SHAPE_OPEN + 2
  let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const [u, v] of points) [u0, u1, v0, v1] = [Math.min(u0, u), Math.max(u1, u), Math.min(v0, v), Math.max(v1, v)]
  ;[u0, v0] = [u0 - pad * SHAPE_CELL, v0 - pad * SHAPE_CELL]
  const width = Math.ceil((u1 - u0) / SHAPE_CELL) + 2 * pad
  const height = Math.ceil((v1 - v0) / SHAPE_CELL) + 2 * pad
  const count = new Uint16Array(width * height)
  for (const [u, v] of points) count[Math.floor((v - v0) / SHAPE_CELL) * width + Math.floor((u - u0) / SHAPE_CELL)]++
  let cells = Uint8Array.from(count, (n) => (n >= SHAPE_POINTS ? 1 : 0))

  /** Grown (or shrunk) by a square of cells, a row's pass and then a column's. */
  const morph = (from, reach, grow) => {
    const pass = (source, step, limit, index) => {
      const next = new Uint8Array(width * height)
      for (let gy = 0; gy < height; gy++)
        for (let gx = 0; gx < width; gx++) {
          let on = !grow
          for (let d = -reach; d <= reach; d++) {
            const [nx, ny] = step === 1 ? [gx + d, gy] : [gx, gy + d]
            const inside = nx >= 0 && ny >= 0 && nx < width && ny < height && source[ny * width + nx] === 1
            if (grow && inside) on = true
            if (!grow && !inside) on = false
          }
          next[gy * width + gx] = on ? 1 : 0
        }
      return next
    }
    return pass(pass(from, 1), width)
  }
  /** The largest piece of what is on. */
  const largest = (from) => {
    const piece = new Int32Array(width * height)
    let [best, bestSize, pieces] = [0, 0, 0]
    for (let k = 0; k < width * height; k++) {
      if (!from[k] || piece[k]) continue
      pieces++
      let size = 0
      const stack = [k]
      piece[k] = pieces
      while (stack.length) {
        const q = stack.pop()
        size++
        const [gx, gy] = [q % width, Math.floor(q / width)]
        for (const [nx, ny] of [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]]) {
          const r = ny * width + nx
          if (nx >= 0 && ny >= 0 && nx < width && ny < height && from[r] && !piece[r]) {
            piece[r] = pieces
            stack.push(r)
          }
        }
      }
      if (size > bestSize) [best, bestSize] = [pieces, size]
    }
    return Uint8Array.from(piece, (p) => (p === best ? 1 : 0))
  }

  cells = largest(morph(morph(cells, SHAPE_CLOSE, true), SHAPE_CLOSE, false))
  // The envelope: walls on both sides of a cell, along its row and along its column.
  const [rowFrom, rowTo] = [new Int32Array(height).fill(width), new Int32Array(height).fill(-1)]
  const [columnFrom, columnTo] = [new Int32Array(width).fill(height), new Int32Array(width).fill(-1)]
  for (let gy = 0; gy < height; gy++)
    for (let gx = 0; gx < width; gx++) {
      if (!cells[gy * width + gx]) continue
      ;[rowFrom[gy], rowTo[gy]] = [Math.min(rowFrom[gy], gx), Math.max(rowTo[gy], gx)]
      ;[columnFrom[gx], columnTo[gx]] = [Math.min(columnFrom[gx], gy), Math.max(columnTo[gx], gy)]
    }
  cells = cells.map((_, k) => {
    const [gx, gy] = [k % width, Math.floor(k / width)]
    return gx >= rowFrom[gy] && gx <= rowTo[gy] && gy >= columnFrom[gx] && gy <= columnTo[gx] ? 1 : 0
  })
  cells = largest(morph(morph(cells, SHAPE_OPEN, false), SHAPE_OPEN, true))

  // Round its edge, inside on the left: anticlockwise.
  const on = (gx, gy) => gx >= 0 && gy >= 0 && gx < width && gy < height && cells[gy * width + gx] === 1
  const next = new Map()
  const name = (gx, gy) => `${gx},${gy}`
  for (let gy = 0; gy < height; gy++)
    for (let gx = 0; gx < width; gx++) {
      if (!on(gx, gy)) continue
      if (!on(gx, gy - 1)) next.set(name(gx, gy), [gx + 1, gy])
      if (!on(gx + 1, gy)) next.set(name(gx + 1, gy), [gx + 1, gy + 1])
      if (!on(gx, gy + 1)) next.set(name(gx + 1, gy + 1), [gx, gy + 1])
      if (!on(gx - 1, gy)) next.set(name(gx, gy + 1), [gx, gy])
    }
  const start = [...next.keys()].map((key) => key.split(',').map(Number)).sort((p, q) => p[1] - q[1] || p[0] - q[0])[0]
  const ring = [start]
  for (let at = next.get(name(...start)); at && name(...at) !== name(...start); at = next.get(name(...at))) ring.push(at)

  const length = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1])
  /** Only the corners: a point the line turns at. */
  const corners = (line) =>
    line.filter((point, i) => {
      const [before, after] = [line[(i - 1 + line.length) % line.length], line[(i + 1) % line.length]]
      if (length(before, point) < 1e-9) return false
      return Math.abs((point[0] - before[0]) * (after[1] - point[1]) - (point[1] - before[1]) * (after[0] - point[0])) > 1e-9
    })
  let shape = corners(ring.map(([gx, gy]) => [u0 + gx * SHAPE_CELL, v0 + gy * SHAPE_CELL]))
  // Each step shorter than a bay given up: the shorter of the two sides beside it moves onto the longer's line.
  while (shape.length > 4) {
    let [shortest, at] = [Infinity, -1]
    shape.forEach((point, i) => {
      const l = length(point, shape[(i + 1) % shape.length])
      if (l < shortest) [shortest, at] = [l, i]
    })
    if (shortest >= SHAPE_LEAST_STEP) break
    const n = shape.length
    const [before, from, to, after] = [(at - 1 + n) % n, at, (at + 1) % n, (at + 2) % n]
    const step = [shape[to][0] - shape[from][0], shape[to][1] - shape[from][1]]
    if (length(shape[before], shape[from]) >= length(shape[to], shape[after])) {
      shape[after] = [shape[after][0] - step[0], shape[after][1] - step[1]]
      shape.splice(to, 1)
    } else {
      shape[before] = [shape[before][0] + step[0], shape[before][1] + step[1]]
      shape.splice(from, 1)
    }
    shape = corners(shape)
  }
  return shape.map(([u, v]) => [round(u * ux - v * uy), round(u * uy + v * ux)])
}

/** The building's floors: the storey its walls repeat at, the roof, and as many floors as storeys fit under it. */
function storeys(x, y, z, footprint, ground, top) {
  const [a, b, , d] = footprint
  const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1]]
  const inside = (px, py) => {
    const [dx, dy] = [px - a[0], py - a[1]]
    const s = (dx * ux + dy * uy) / (ux * ux + uy * uy)
    const t = (dx * vx + dy * vy) / (vx * vx + vy * vy)
    return s >= 0 && s <= 1 && t >= 0 && t <= 1
  }
  // The storey: the strongest repeat of the walls' height profile.
  const profile = new Float64Array(Math.ceil(STOREY_SPAN / PROFILE_STEP))
  for (let i = 0; i < z.length; i++) {
    const k = Math.floor((z[i] - ground - 1) / PROFILE_STEP)
    if (k >= 0 && k < profile.length) profile[k]++
  }
  const reach = Math.floor(STOREY_TREND / PROFILE_STEP)
  const detail = Array.from(profile, (v, i) => {
    let [sum, n] = [0, 0]
    for (let j = Math.max(0, i - reach); j <= Math.min(profile.length - 1, i + reach); j++) [sum, n] = [sum + profile[j], n + 1]
    return v - sum / n
  })
  let [storey, strongest] = [0, -Infinity]
  for (let lag = Math.ceil(STOREY_LEAST / PROFILE_STEP); lag <= Math.floor(STOREY_MOST / PROFILE_STEP); lag++) {
    let [sum, n] = [0, 0]
    for (let i = 0; i + lag < detail.length; i++) [sum, n] = [sum + detail[i] * detail[i + lag], n + 1]
    if (sum / n > strongest) [storey, strongest] = [lag * PROFILE_STEP, sum / n]
  }
  // The roof: the densest band in the upper half, over the building's outline.
  const bands = new Array(Math.ceil((top - ground) / ROOF_STEP) + 1).fill(0)
  for (let i = 0; i < z.length; i++) {
    if (z[i] < ground || !inside(x[i], y[i])) continue
    const k = Math.floor((z[i] - ground) / ROOF_STEP)
    if (k < bands.length) bands[k]++
  }
  let roof = Math.floor(bands.length / 2)
  for (let k = roof; k < bands.length; k++) if (bands[k] > bands[roof]) roof = k
  const height = roof * ROOF_STEP
  const count = Math.max(1, Math.round(height / storey))
  // Each line between two floors sits on the slab the facade shows nearest it: its densest band, the slab's edge.
  const facade = new Float64Array(Math.ceil(height / PROFILE_STEP) + 1)
  const [along, across] = [Math.hypot(ux, uy), Math.hypot(vx, vy)]
  for (let i = 0; i < z.length; i++) {
    const [dx, dy] = [x[i] - a[0], y[i] - a[1]]
    const [u, v] = [(dx * ux + dy * uy) / along, (dx * vx + dy * vy) / across]
    if (u < 0 || v < 0 || u > along || v > across || Math.min(u, v, along - u, across - v) > FACADE_SEARCH) continue
    const k = Math.floor((z[i] - ground) / PROFILE_STEP)
    if (k >= 0 && k < facade.length) facade[k]++
  }
  const line = (share) => {
    const even = share * height
    let [best, most] = [even, -1]
    for (let k = Math.ceil((even - SLAB_REACH) / PROFILE_STEP); k <= Math.floor((even + SLAB_REACH) / PROFILE_STEP); k++) {
      if (k >= 0 && k < facade.length && facade[k] > most) [best, most] = [(k + 0.5) * PROFILE_STEP, facade[k]]
    }
    return best
  }
  const lines = [0, ...Array.from({ length: count - 1 }, (_, i) => line((i + 1) / count)), height]
  return Array.from({ length: count }, (_, i) => ({ id: String(i), z0: round(ground + lines[i]), z1: round(ground + lines[i + 1]) }))
}

const extents = {}
for (const id of readdirSync(tours).sort()) {
  const file = path.join(tours, id, 'scene.sog')
  if (!existsSync(file)) continue
  const { footprint, levels, ...found } = await measure(file)
  // The floors are the 3D team's, delivered with the model (scripts/take-tours.mjs wrote floors.json); only their count is kept here.
  const delivered = path.join(tours, id, 'floors.json')
  if (existsSync(delivered)) found.floors = JSON.parse(readFileSync(delivered, 'utf8')).buildings[0].floors.length
  else delete found.floors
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
