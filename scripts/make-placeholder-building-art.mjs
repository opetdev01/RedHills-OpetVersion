#!/usr/bin/env node
/**
 * Placeholder labels and badges for the masterplan's buildings (2026-11-19),
 * until the design team draws the real ones.
 *
 *   npm run buildings                                  (outlines first)
 *   node scripts/make-placeholder-building-art.mjs
 *   npm run buildings                                  (again, now with these)
 *
 * The engine needs one label drawing and one badge drawing per building on
 * each view. The labels are shown as words (`buildingLabels.words`), so their
 * drawings are never seen: only the tip of each pin is read from them, which
 * is where the name rests. The badge drawing only gives the box the engine
 * puts the badge's words in.
 *
 * Nothing here is typed: every point comes from the outline `npm run buildings`
 * read from the design team's artwork (project/data/buildings.json). The pin
 * and the badge sit at a point inside the building, found along the line
 * across its middle, so they land on the building even when its shape bends.
 *
 * When the real drawings arrive, delete assets/buildings/placeholder/, point
 * `labels` and `badges` in project/delivery.ts at the delivered folders, and
 * run `npm run buildings`.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const { buildings } = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'buildings.json'), 'utf8'))
const frames = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'frames.json'), 'utf8'))
const out = path.join(root, 'assets', 'buildings', 'placeholder')

/** A point inside the outline: the middle of the widest stretch of it along the line through its centre of area. */
function inside(polygon) {
  let area = 0
  let cy = 0
  for (let i = 0; i < polygon.length; i++) {
    const [x0, y0] = polygon[i]
    const [x1, y1] = polygon[(i + 1) % polygon.length]
    const cross = x0 * y1 - x1 * y0
    area += cross
    cy += (y0 + y1) * cross
  }
  const y = cy / (3 * area)
  const crossings = []
  for (let i = 0; i < polygon.length; i++) {
    const [x0, y0] = polygon[i]
    const [x1, y1] = polygon[(i + 1) % polygon.length]
    if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) crossings.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0))
  }
  crossings.sort((a, b) => a - b)
  let best = [crossings[0], crossings[1]]
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    if (crossings[i + 1] - crossings[i] > best[1] - best[0]) best = [crossings[i], crossings[i + 1]]
  }
  return { x: (best[0] + best[1]) / 2, y, span: best[1] - best[0] }
}

const svg = (frame, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${frame.width} ${frame.height}">${body}</svg>\n`
const r = (n) => Math.round(n * 10) / 10

rmSync(out, { recursive: true, force: true })
const written = {}
for (const building of buildings) {
  const shapes = [building.hotspot, ...(building.otherFrames ?? [])]
  for (const shape of shapes) {
    const frame = frames[shape.frame]
    const at = inside(shape.polygon)
    // Sized from the building's own width along that line: the label's drawing is never shown, the badge's only gives its box.
    const w = at.span / 2
    const h = w / 4
    const label = `<path d="M${r(at.x - w / 2)} ${r(at.y - 2 * h)}h${r(w)}v${r(h)}H${r(at.x + h / 3)}L${r(at.x)} ${r(at.y)}L${r(at.x - h / 3)} ${r(at.y - h)}H${r(at.x - w / 2)}Z"/>`
    // The badge a third of the building's width, so it stays smaller than the building when zoomed in.
    const bw = at.span / 3
    const bh = bw / 4
    const badge = `<rect x="${r(at.x - bw / 2)}" y="${r(at.y + bh / 2)}" width="${r(bw)}" height="${r(bh)}"/>`
    for (const [kind, body] of [['labels', label], ['badges', badge]]) {
      const folder = path.join(out, shape.frame, kind)
      mkdirSync(folder, { recursive: true })
      writeFileSync(path.join(folder, `${building.id}.svg`), svg(frame, body))
    }
    written[shape.frame] = (written[shape.frame] ?? 0) + 1
  }
}
for (const [frame, count] of Object.entries(written)) console.log(`${frame}: ${count} labels and ${count} badges`)
