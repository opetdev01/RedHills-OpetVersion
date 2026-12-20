#!/usr/bin/env node
/**
 * How far each Region place is from the site, and about how long the drive.
 *
 *   node scripts/region-distances.mjs
 *
 * Writes src/ui/place-distances.json (read by src/ui/PlaceNote.tsx): for every road in assets/layers
 * (L1.3-connections-<id>.svg), its length in metres and an estimated drive in
 * minutes. Run it again after a road is redrawn (scripts/take-region-roads.mjs).
 *
 * The length is measured along the road as drawn, on the earth: every point of
 * the line is placed on the earth through assets/geo/frame.json (where the
 * Region's earlier 3840×2160 picture sits, fitted on roads and coastline), and
 * the earlier picture's place in today's picture is read from an overlay that
 * was moved onto it by scripts/fit-region-overlays.mjs (its group transform).
 * A place past the picture's edge (assets/geo/beyond.json) adds the way on from
 * where its road leaves the picture: the straight line to the place, made
 * longer by ROAD_WINDING, as roads are not straight.
 *
 * The drive is an estimate, not a route planner's: the first TOWN_KM at
 * TOWN_KMH (Sahl Hasheesh's own roads), the rest at ROAD_KMH (the coast road),
 * rounded up to a whole minute.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'

const TOWN_KM = 3
const TOWN_KMH = 35
const ROAD_KMH = 75
const ROAD_WINDING = 1.25

const root = path.join(import.meta.dirname, '..')
const layers = path.join(root, 'assets', 'layers')
const geo = JSON.parse(readFileSync(path.join(root, 'assets', 'geo', 'frame.json'), 'utf8'))
const beyond = JSON.parse(readFileSync(path.join(root, 'assets', 'geo', 'beyond.json'), 'utf8'))

// The earlier picture's size, as frame.json names it.
const size = geo.note.match(/(\d+)\s*[x×]\s*(\d+)/)
if (!size) throw new Error('assets/geo/frame.json: its note does not say the picture size it was fitted on')
const [OLD_W, OLD_H] = [Number(size[1]), Number(size[2])]

/** The overall scale and offset of an overlay's nested translate()/scale() groups. */
function groupTransform(svg) {
  let k = 1, tx = 0, ty = 0
  for (const g of svg.matchAll(/<g transform="([^"]+)"/g)) {
    for (const [, fn, args] of g[1].matchAll(/(translate|scale)\(([^)]+)\)/g)) {
      const [a, b] = args.split(/[\s,]+/).map(Number)
      if (fn === 'translate') { tx += k * a; ty += k * (b ?? 0) }
      else k *= a
    }
  }
  return { k, tx, ty }
}

/*
 * The overlays have since been redrawn on today's canvas (the UI team's web and phone
 * update), so none carries the move any more: it is read from the site outline as
 * scripts/fit-region-overlays.mjs moved it, in the commit that took the places in
 * (2026-12-20).
 */
function movedOnce() {
  try {
    const t = groupTransform(execSync('git show 3af56a5:assets/layers/L1.1-site-outline.svg', { cwd: root }).toString())
    return t.tx !== 0 || t.ty !== 0 ? t : undefined
  } catch {
    return undefined
  }
}

// Where the earlier picture lies in today's: from an overlay drawn on it and moved, untouched, into a group.
const moved = readdirSync(layers)
  .map((f) => readFileSync(path.join(layers, f), 'utf8'))
  .map(groupTransform)
  .find((t) => t.tx !== 0 || t.ty !== 0) ?? movedOnce()
if (!moved) throw new Error('no overlay carries the move from the earlier picture (scripts/fit-region-overlays.mjs)')

/** Today's picture pixel → [lon, lat]. */
function onEarth([x, y]) {
  const u = (x - moved.tx) / moved.k / OLD_W
  const v = (y - moved.ty) / moved.k / OLD_H
  const { topLeft: a, topRight: b, bottomLeft: c } = geo
  return [a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]), a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])]
}

/** Metres between two [lon, lat] (haversine). */
function metres([lon1, lat1], [lon2, lat2]) {
  const r = Math.PI / 180, R = 6371008.8
  const dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Points along a path (M L H V C, absolute), each curve sampled finely. */
function trace(d) {
  const toks = d.match(/[MLCHVZ]|-?\d*\.?\d+(?:e-?\d+)?/gi)
  const out = []
  let cmd, x = 0, y = 0, i = 0
  while (i < toks.length) {
    const t = toks[i]
    if (/[a-z]/i.test(t)) {
      if (t !== t.toUpperCase()) throw new Error(`relative path command ${t}`)
      cmd = t; i++; continue
    }
    if (cmd === 'M' || cmd === 'L') { x = +toks[i]; y = +toks[i + 1]; i += 2; out.push([x, y]) }
    else if (cmd === 'H') { x = +toks[i]; i += 1; out.push([x, y]) }
    else if (cmd === 'V') { y = +toks[i]; i += 1; out.push([x, y]) }
    else if (cmd === 'C') {
      const [x1, y1, x2, y2, x3, y3] = toks.slice(i, i + 6).map(Number)
      for (let s = 1; s <= 32; s++) {
        const t3 = s / 32, m = 1 - t3
        out.push([
          m ** 3 * x + 3 * m * m * t3 * x1 + 3 * m * t3 * t3 * x2 + t3 ** 3 * x3,
          m ** 3 * y + 3 * m * m * t3 * y1 + 3 * m * t3 * t3 * y2 + t3 ** 3 * y3,
        ])
      }
      x = x3; y = y3; i += 6
    } else throw new Error(`unexpected path command ${cmd}`)
  }
  return out
}

const minutes = (m) => {
  const km = m / 1000
  const town = Math.min(km, TOWN_KM)
  return Math.max(1, Math.ceil((town / TOWN_KMH + (km - town) / ROAD_KMH) * 60))
}

const result = {}
for (const file of readdirSync(layers).filter((f) => /^L1\.3-connections-.+\.svg$/.test(f)).sort()) {
  const id = file.replace(/^L1\.3-connections-|\.svg$/g, '')
  const svg = readFileSync(path.join(layers, file), 'utf8')
  const t = groupTransform(svg)
  const d = svg.match(/<path d="([^"]+)"[^>]*stroke=/)[1]
  const pts = trace(d).map(([x, y]) => onEarth([x * t.k + t.tx, y * t.k + t.ty]))
  let m = 0
  for (let i = 1; i < pts.length; i++) m += metres(pts[i - 1], pts[i])

  let onward = 0
  if (beyond[id]) {
    // From the road's end farther from the site (the one at the picture's edge) to the place.
    const [a, b] = [pts[0], pts[pts.length - 1]]
    const edge = metres(a, beyond[id].at) < metres(b, beyond[id].at) ? a : b
    onward = metres(edge, beyond[id].at) * ROAD_WINDING
  }
  const total = m + onward
  result[id] = { metres: Math.round(total / 10) * 10, minutes: minutes(total) }
  console.log(`${id.padEnd(22)} ${(m / 1000).toFixed(2)} km drawn${onward ? ` + ${(onward / 1000).toFixed(2)} km beyond the picture` : ''} → ${(total / 1000).toFixed(1)} km, ~${result[id].minutes} min`)
}

const sorted = Object.fromEntries(Object.entries(result).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(
  path.join(root, 'src', 'ui', 'place-distances.json'),
  `${JSON.stringify(sorted, null, 2)}\n`,
)
