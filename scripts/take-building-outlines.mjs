#!/usr/bin/env node
/**
 * Take the design team's building outlines into assets/buildings/.
 *
 *   node scripts/take-building-outlines.mjs "Y:\OPETShare\Red Hills\Buildings_svgs"
 *
 * The delivery (2026-12-01) has one folder per masterplan view — View1, View2,
 * View3 — and one SVG per building in each, exported from Illustrator, each
 * holding the one outline it draws. The design team numbers the files its own
 * way (1 to 10, or 1-01 to 10-01 in View3); `RENAME` says which of this
 * project's files each one becomes, so the tables in project/delivery.ts keep
 * naming the same buildings. Matched by laying each new outline over the one
 * it replaces (.capture/svg-match/match.mjs): most are the same shape in the
 * same place, and the one left over in each view is the middle building, b11.
 *
 * A file that still carries hidden outlines (the 2026-11-16 delivery did) keeps
 * only the visible one, exactly as drawn, on the file's own canvas. No
 * coordinate is typed or changed here; a re-export is re-taken by running this
 * again, then `npm run buildings`.
 *
 * The delivery is only read. Nothing on the shared drive is changed.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const VIEWS = { View1: 'masterplan-1', View2: 'masterplan-2', View3: 'masterplan-3' }
/** The delivered file's name → this project's file name, per view. */
const RENAME = {
  View1: {
    '1': '1-01', '2': '3-01', '3': '4-01', '4': '5-01', '5': '6-01',
    '6': '7-01', '7': '8-01', '8': '9-01', '9': '10-01', '10': '11-01',
  },
  View2: {
    '1': '1-01', '2': '2-01', '3': '3-01', '4': '4-01', '5': '5-01',
    '6': '7-01', '7': '8-01', '8': '9-01', '9': '10-01', '10': '11-01',
  },
  View3: {
    '1-01': '1-01', '2-01': '2-01', '3-01': '3-01', '4-01': '4-01', '5-01': '5-01',
    '6-01': '6-01', '7-01': '7-01', '8-01': '8-01', '9-01': '9-01', '10-01': '11-01',
  },
}
const from = process.argv[2]
if (!from) {
  console.error('Say where the delivery is: node scripts/take-building-outlines.mjs "<folder with View1, View2, View3>"')
  process.exit(1)
}
const to = path.join(import.meta.dirname, '..', 'assets', 'buildings')

const problems = []
const written = {}
for (const [delivered, view] of Object.entries(VIEWS)) {
  const folder = path.join(from, delivered)
  const files = readdirSync(folder).filter((name) => name.toLowerCase().endsWith('.svg'))
  if (files.length === 0) problems.push(`${delivered} holds no SVG files`)
  const names = RENAME[delivered]
  for (const file of files) if (!(file.slice(0, -4) in names)) problems.push(`${delivered}/${file} is not in RENAME: which building is it?`)
  for (const name of Object.keys(names)) if (!files.includes(`${name}.svg`)) problems.push(`${delivered}/${name}.svg did not come`)
  written[view] = []
  for (const file of files) {
    const svg = readFileSync(path.join(folder, file), 'utf8')
    const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1]
    if (!viewBox) {
      problems.push(`${delivered}/${file} has no viewBox`)
      continue
    }
    const styles = Object.fromEntries([...svg.matchAll(/\.([\w-]+)\s*\{([^}]*)\}/g)].map((m) => [m[1], m[2]]))
    const shapes = [...svg.matchAll(/<(polygon|path|rect|polyline|ellipse|circle)\b[^>]*?\/>/gs)]
    const visible = shapes.filter((m) => {
      const cls = m[0].match(/class="([^"]+)"/)?.[1]
      const style = cls ? styles[cls] ?? '' : ''
      return !/display\s*:\s*none/.test(style) && !/display\s*:\s*none/.test(m[0])
    })
    if (visible.length !== 1) {
      problems.push(`${delivered}/${file} shows ${visible.length} outlines; one file is one building`)
      continue
    }
    const shape = visible[0][0].replace(/\s+class="[^"]*"/, ' fill="#6D0000" fill-opacity="0.5"')
    written[view].push({
      file: `${names[file.slice(0, -4)]}.svg`,
      text: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">\n${shape}\n</svg>\n`,
    })
  }
}
if (problems.length > 0) {
  for (const problem of problems) console.error(`  ✗ ${problem}`)
  console.error(`\n${problems.length} problem(s). Nothing was written.`)
  process.exit(1)
}
for (const [view, files] of Object.entries(written)) {
  const folder = path.join(to, view)
  // Only the outlines: the placeholder labels and badges live beside them, in placeholder/.
  for (const name of readdirSync(folder).filter((name) => name.endsWith('.svg'))) rmSync(path.join(folder, name))
  mkdirSync(folder, { recursive: true })
  for (const { file, text } of files) writeFileSync(path.join(folder, file), text, 'utf8')
  console.log(`${view}: ${files.length} outline(s)`)
}
