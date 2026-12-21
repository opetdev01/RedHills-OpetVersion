#!/usr/bin/env node
/**
 * Take where Nour wrote the beach's name on the Region (2026-12-20).
 *
 *   node scripts/take-beach-name.mjs "assets/pins/Sand Beach.svg"
 *
 * Her drawing is the English words as shapes, on an arc along the shore. English shows
 * her letters as drawn; the other languages are written by the map on the same arc, as
 * long as hers (src/ui/beach-name.ts). So what is taken is the letters, their edge and
 * colour, the arc they stand on, how far along it they run, and the brush stroke behind
 * them with its glow when she gives it one (its outline written shorter, to a tenth of a
 * picture pixel).
 *
 * Writes src/ui/beach-name.json, in the Region picture's own units.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { optimize } from 'svgo'

const root = path.join(import.meta.dirname, '..')
const [file] = process.argv.slice(2)
if (!file) {
  console.error('Usage: node scripts/take-beach-name.mjs <name SVG>')
  process.exit(1)
}
const svg = readFileSync(file, 'utf8')
const f = (v) => +v.toFixed(2)

/** Every letter's points (M L H V C Z, absolute; a curve by its ends, as these letters' are drawn). */
const shapes = [...svg.slice(svg.indexOf('<defs>')).matchAll(/<path[^>]*\sd="([^"]*)"/g)].map(([, d]) => d)
const letters = shapes.map((d) => {
  const out = []
  let x = 0, y = 0
  for (const [, cmd, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (args.match(/-?\d*\.?\d+/g) ?? []).map(Number)
    if (cmd === 'H') for (const v of n) out.push([(x = v), y])
    else if (cmd === 'V') for (const v of n) out.push([x, (y = v)])
    else if (cmd === 'M' || cmd === 'L') for (let i = 0; i < n.length; i += 2) out.push([(x = n[i]), (y = n[i + 1])])
    else if (cmd === 'C') for (let i = 0; i < n.length; i += 6) out.push([(x = n[i + 4]), (y = n[i + 5])])
    else if (cmd !== 'Z') throw new Error(`a letter drawn with ${cmd}: not read`)
  }
  return out
})
if (letters.length < 3) throw new Error(`${letters.length} letters found: an arc needs three`)

/** The circle nearest a set of points (least squares). */
function circle(pts) {
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length
  let suu = 0, svv = 0, suv = 0, a = 0, b = 0
  for (const [px, py] of pts) {
    const u = px - mx, v = py - my
    suu += u * u; svv += v * v; suv += u * v
    a += (u * (u * u + v * v)) / 2; b += (v * (u * u + v * v)) / 2
  }
  const det = suu * svv - suv * suv
  const u = (a * svv - b * suv) / det, v = (b * suu - a * suv) / det
  return { x: u + mx, y: v + my, r: Math.sqrt(u * u + v * v + (suu + svv) / pts.length) }
}
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]
// The foot of each letter: its point nearest the arc's middle; looked for again from the better circle.
const middle = (l) => [0, 1].map((i) => (Math.min(...l.map((p) => p[i])) + Math.max(...l.map((p) => p[i]))) / 2)
let arc = circle(letters.map(middle))
const from = (p) => Math.hypot(p[0] - arc.x, p[1] - arc.y)
for (let i = 0; i < 20; i++) arc = circle(letters.map((l) => l.reduce((a, p) => (from(p) < from(a) ? p : a))))
const feet = letters.map((l) => Math.min(...l.map(from)))
const turn = (p) => Math.atan2(p[1] - arc.y, p[0] - arc.x)
const turns = letters.flat().map(turn)

// The brush stroke: the one coloured shape under the letters, in a shadowed group or not.
const brushShape = svg.match(/<path\b[^>]*\sfill="#[0-9a-fA-F]{3,6}"[^>]*>/)?.[0]
if (!brushShape) throw new Error('no brush stroke behind the letters')
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]
const shorter = optimize(`<svg xmlns="http://www.w3.org/2000/svg">${brushShape}</svg>`, {
  plugins: [{ name: 'convertPathData', params: { floatPrecision: 1 } }],
}).data
const glow = svg.includes('<feOffset') ? svg.slice(svg.indexOf('<feOffset'), svg.indexOf('</filter>')) : null

const out = {
  from: path.basename(file),
  canvas: Number(svg.match(/<svg[^>]*\swidth="([\d.]+)"/)[1]),
  arc: { x: f(arc.x), y: f(arc.y), r: f(median(feet)) },
  middle: +((Math.min(...turns) + Math.max(...turns)) / 2).toFixed(4),
  length: f((Math.max(...turns) - Math.min(...turns)) * median(feet)),
  color: attr(svg.match(/<use[^>]*>/)[0], 'fill'),
  edge: Number(svg.match(/stroke-width="([\d.]+)"/)[1]),
  letters: shapes,
  brush: { color: attr(brushShape, 'fill'), opacity: Number(attr(brushShape, 'fill-opacity') ?? 1), shape: attr(shorter, 'd') },
  // Its shadow as drawn: a soft light edge, outside the stroke only.
  glow: glow && { x: Number(attr(glow, 'dx')), y: Number(attr(glow, 'dy')), blur: Number(attr(glow, 'stdDeviation')), tint: attr(glow.match(/<feColorMatrix[^>]*>/)[0], 'values') },
}
writeFileSync(path.join(root, 'src', 'ui', 'beach-name.json'), JSON.stringify(out, null, 2) + '\n')
console.log({ ...out, letters: shapes.length, brush: { ...out.brush, shape: out.brush.shape.length } }, 'feet off the arc:', feet.map((r) => f(r - median(feet))).join(' '))
