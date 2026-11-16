#!/usr/bin/env node
/**
 * Take the design team's building outlines into assets/buildings/.
 *
 *   node scripts/take-building-outlines.mjs "\\CubeMainNas\Cube CDS\OPETShare\Red Hills\Buildings_svgs"
 *
 * The delivery (2026-11-16) has one folder per masterplan view — MP01, MP02,
 * MP03 — and one SVG per building in each, exported from Illustrator. Every
 * file carries all eleven outlines with ten of them hidden, and a hidden link
 * to the render on the NAS. `map-buildings` reads one shape per file, so this
 * keeps only the visible outline, exactly as drawn, on the file's own canvas.
 * No coordinate is typed or changed here; a re-export is re-taken by running
 * this again, then `npm run buildings`.
 *
 * The delivery is only read. Nothing on the shared drive is changed.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const VIEWS = { MP01: 'masterplan-1', MP02: 'masterplan-2', MP03: 'masterplan-3' }
const from = process.argv[2]
if (!from) {
  console.error('Say where the delivery is: node scripts/take-building-outlines.mjs "<folder with MP01, MP02, MP03>"')
  process.exit(1)
}
const to = path.join(import.meta.dirname, '..', 'assets', 'buildings')

const problems = []
const written = {}
for (const [delivered, view] of Object.entries(VIEWS)) {
  const folder = path.join(from, delivered)
  const files = readdirSync(folder).filter((name) => name.toLowerCase().endsWith('.svg'))
  if (files.length === 0) problems.push(`${delivered} holds no SVG files`)
  written[view] = []
  for (const file of files) {
    const svg = readFileSync(path.join(folder, file), 'utf8')
    const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1]
    if (!viewBox) {
      problems.push(`${delivered}/${file} has no viewBox`)
      continue
    }
    const styles = Object.fromEntries([...svg.matchAll(/\.(st\d+)\{([^}]*)\}/g)].map((m) => [m[1], m[2]]))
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
      file,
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
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  for (const { file, text } of files) writeFileSync(path.join(folder, file), text, 'utf8')
  console.log(`${view}: ${files.length} outline(s)`)
}
