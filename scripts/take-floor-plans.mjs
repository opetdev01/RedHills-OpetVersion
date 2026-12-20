#!/usr/bin/env node
/**
 * The client's floor plans, laid out as the engine takes them (2026-11-24).
 *
 *   python -I scripts/read-unit-sheets.py "<FinalData folder>"   (the sheets first)
 *   node scripts/take-floor-plans.mjs "<FinalData folder>"
 *   npm run scenes
 *
 * (2026-12-13) B05, B07, B09 and B10 came as slide decks; read-unit-slides.py
 * makes the same files from them first, and this script takes them alike.
 *
 * The delivery (RED-HILLS-HANDOFF.md) gives each building a picture per floor
 * and one SVG per flat, drawn over that picture in its pixels. The engine takes
 * a floor as a folder holding its picture and one SVG with a shape per flat,
 * numbered by where each sits, and the client's code for each number. So for
 * each picture this copies the picture and puts the flats drawn on it into one
 * SVG — every path as the client drew it, nothing moved or typed — and works
 * out which number is which code from the engine's own reading order.
 *
 * - A floor is a picture. Its level is the picture's: Ground "G", First "1",
 *   Second "2", Third "3"; B05's second is its "G1", as its codes say. In B08 a few flats sit on a picture whose name is
 *   not their inventory floor (the handoff says so); they are shown where
 *   they are drawn.
 * - A "Typical" picture serves several floors: its shapes are drawn once, from
 *   its lowest floor's flats, and each other floor's flats are matched to them
 *   by where they sit.
 * - A duplex (B08) is drawn on two pictures: it is a flat on both.
 * - The roofs hold no flats, so they are not floors here.
 *
 * Writes assets/floor-plans/<folder>/ for each picture, and
 * project/floor-plans.json: each building's floors and codes, which
 * project/delivery.ts declares. The shared drive is only read.
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { readOutlineFolder } from '../node_modules/map-engine/dist/tools/asset-pipeline/scene/outlines.js'
import { readingOrder } from '../node_modules/map-engine/dist/tools/asset-pipeline/scene/run-floor-plans.js'

const root = path.join(import.meta.dirname, '..')
const delivery = process.argv[2]
if (!delivery) {
  console.error('Say where the delivery is: node scripts/take-floor-plans.mjs "<FinalData folder>"')
  process.exit(1)
}
const sheets = JSON.parse(readFileSync(path.join(root, 'assets', 'floor-plans', 'units.json'), 'utf8'))
const out = path.join(root, 'assets', 'floor-plans')

/** A picture's floor, by the first word of its name. */
const LEVELS = { Ground: { level: 'G', key: 'plans.floor.ground' }, G1: { level: 'G1', key: 'plans.floor.g1' }, First: { level: '1', key: 'plans.floor.first' }, Second: { level: '2', key: 'plans.floor.second' }, Third: { level: '3', key: 'plans.floor.third' }, Fourth: { level: '4', key: 'plans.floor.fourth' } }

/** A flat's outline in its own file: its one path, and where its corners' middle is. */
function flatOf(file) {
  const svg = readFileSync(file, 'utf8')
  const tag = svg.match(/<path\b[^>]*\/>/)?.[0]
  const d = tag?.match(/\sd="([^"]*)"/)?.[1]
  if (!tag || !d) throw new Error(`${file}: no path`)
  const points = [...d.matchAll(/(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g)].map(([, x, y]) => [Number(x), Number(y)])
  const middle = points.reduce(([sx, sy], [x, y]) => [sx + x / points.length, sy + y / points.length], [0, 0])
  const viewBox = svg.match(/viewBox="([^"]*)"/)?.[1]
  return { tag, middle, viewBox }
}

/** Floors from the ground up. */
const ORDER = ['G', 'G1', '1', '2', '3', '4']
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const problems = []
const plans = {}

for (const [building, sheet] of Object.entries(sheets)) {
  // B05, B07, B09 and B10 were read from the client's slides (scripts/read-unit-slides.py), into this project's own .capture.
  const folder = sheet.root ? path.join(root, sheet.root) : path.join(delivery, sheet.folder)
  // Every placement: a flat on a picture. A duplex has two.
  const placements = sheet.units.flatMap((unit) => [
    { unit, svg: unit['SVG file'], picture: unit['Floor JPEG'] },
    ...(unit['Additional SVG'] && unit['Additional floor JPEG'] ? [{ unit, svg: unit['Additional SVG'], picture: unit['Additional floor JPEG'] }] : []),
  ])
  const pictures = [...new Set(placements.map((placement) => placement.picture))]
  const floors = []
  for (const picture of pictures) {
    const stem = path.basename(picture, path.extname(picture))
    const word = stem.split('-')[0]
    const here = placements.filter((placement) => placement.picture === picture).map((placement) => ({ ...placement, ...flatOf(path.join(folder, placement.svg)) }))
    // The floors this picture serves: its own, or, for a Typical one, each flat's inventory floor.
    const serves = word === 'Typical' ? [...new Set(here.map(({ unit }) => unit.Floor))].sort((a, b) => LEVELS[a].level.localeCompare(LEVELS[b].level)) : [word]
    if (serves.some((floor) => !LEVELS[floor])) {
      problems.push(`${building} ${picture}: a floor that is not Ground, G1, First, Second, Third or Fourth (${serves.join(', ')})`)
      continue
    }
    const drawn = word === 'Typical' ? here.filter(({ unit }) => unit.Floor === serves[0]) : here
    const name = stem
    const into = path.join(out, name)
    rmSync(into, { recursive: true, force: true })
    mkdirSync(into, { recursive: true })
    copyFileSync(path.join(folder, picture), path.join(into, path.basename(picture)))
    const viewBox = drawn[0].viewBox
    if (drawn.some((flat) => flat.viewBox !== viewBox)) problems.push(`${name}: its flats are drawn on canvases of different sizes`)
    writeFileSync(path.join(into, `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">\n${drawn.map((flat) => flat.tag).join('\n')}\n</svg>\n`)

    // The engine's numbers for the shapes, as it will read them.
    const read = readOutlineFolder(into)
    if (typeof read === 'string') {
      problems.push(`${name} ${read}`)
      continue
    }
    const order = readingOrder(read.shapes, read.size[1])
    const middles = order.map((shape) => {
      const ring = read.shapes[shape].rings[0]
      return ring.reduce(([sx, sy], [x, y]) => [sx + x / ring.length, sy + y / ring.length], [0, 0])
    })
    for (const floor of serves) {
      const flats = here.filter(({ unit }) => word !== 'Typical' || unit.Floor === floor)
      const codes = {}
      for (const flat of flats) {
        const distances = middles.map((middle) => near(middle, flat.middle))
        const number = distances.indexOf(Math.min(...distances)) + 1
        if (Math.min(...distances) > 0.03 * read.size[0]) problems.push(`${name} ${floor}: ${flat.unit.Code} sits on no drawn flat`)
        if (codes[number]) problems.push(`${name} ${floor}: ${codes[number]} and ${flat.unit.Code} are both flat ${number}`)
        codes[number] = flat.unit.Code
      }
      floors.push({ key: LEVELS[floor].key, level: LEVELS[floor].level, outlines: name, codes })
      console.log(`${name}: ${LEVELS[floor].level} — ${Object.keys(codes).length} of ${order.length} flats named`)
    }
  }
  floors.sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level))
  plans[building] = floors
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
writeFileSync(path.join(root, 'project', 'floor-plans.json'), `${JSON.stringify(plans, null, 2)}\n`)
console.log('Written to project/floor-plans.json.')
