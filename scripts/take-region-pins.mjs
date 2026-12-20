#!/usr/bin/env node
/**
 * Take the UI team's Region pins into the place marks.
 *
 *   node scripts/take-region-pins.mjs <pins SVG>
 *
 * Nour's "Location Pins" (2026-11-22): one pin per place on the Region
 * picture's canvas — a white pin head with the place's kind drawn in it
 * (a cross, columns, a bag, a boat, waves), standing on an orange dot that is
 * the place's exact spot. Run scripts/take-region-roads.mjs with the same file
 * first: it puts each place's mark on its pin's dot, so here every pin is
 * matched to the mark whose dot it stands on.
 *
 * Writes, beside src/ui/PlaceMarks.css (which draws them):
 *   - src/ui/pins/<id>.svg  each pin's head and its drawing, exactly as Nour
 *     drew it with its shadow, cut to the shadow's box;
 *   - src/ui/place-pins.css which head each place wears, and where the head
 *     sits against the mark's dot, in the dot's own widths — so the head keeps
 *     its proportion to the dot at every size, and the dot's width on the
 *     picture (--pin-canvas), so a pin is drawn the size she drew it on the
 *     map. All of it read from her file.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const REACH = 5 // canvas px: a pin's dot and its mark's dot are the same point, give or take rounding

const root = path.join(import.meta.dirname, '..')
const layers = path.join(root, 'assets', 'layers')
const out = path.join(root, 'src', 'ui', 'pins')
const [pinsFile] = process.argv.slice(2)
if (!pinsFile) {
  console.error('Usage: node scripts/take-region-pins.mjs <pins SVG>')
  process.exit(1)
}
const svg = readFileSync(pinsFile, 'utf8')

const f = (v) => +v.toFixed(4)
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]

/** The box of a path drawn as a circle (its points and handles), and its middle. */
function circle(d) {
  const n = d.match(/-?\d*\.?\d+/g).map(Number)
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, d: x1 - x0 }
}

/** The overall scale and offset of an overlay's nested translate()/scale() groups. */
function groupTransform(text) {
  let k = 1, tx = 0, ty = 0
  for (const g of text.matchAll(/<g transform="([^"]+)"/g)) {
    for (const [, fn, args] of g[1].matchAll(/(translate|scale)\(([^)]+)\)/g)) {
      const [a, b] = args.split(/[\s,]+/).map(Number)
      if (fn === 'translate') { tx += k * a; ty += k * (b ?? 0) }
      else k *= a
    }
  }
  return { k, tx, ty }
}

// Every place mark's dot on the Region, on the picture's canvas.
const marks = readdirSync(layers)
  .filter((file) => /^L1\.2-destinations-.+\.svg$/.test(file))
  .map((file) => {
    const text = readFileSync(path.join(layers, file), 'utf8')
    const t = groupTransform(text)
    const c = text.match(/<circle[^>]*>/)[0]
    return {
      id: file.replace(/^L1\.2-destinations-|\.svg$/g, ''),
      x: Number(attr(c, 'cx')) * t.k + t.tx,
      y: Number(attr(c, 'cy')) * t.k + t.ty,
      d: Number(attr(c, 'r')) * 2 * t.k,
    }
  })

const filters = Object.fromEntries(
  [...svg.matchAll(/<filter id="([^"]+)"[\s\S]*?<\/filter>/g)].map(([text, id]) => [id, text]),
)

// One top-level group per pin: its dot, its head, then the drawing in the head.
const pins = [...svg.matchAll(/<g clip-path="url\(#[^)]+\)">([\s\S]*?)\n<\/g>(?=\n<g clip-path|\n<defs>)/g)].map(([, body]) => body)
if (!pins.length) throw new Error(`${pinsFile}: no pins found`)

mkdirSync(out, { recursive: true })
const rules = []
const taken = new Set()
for (const body of pins) {
  const [dotGroup, headGroup] = [...body.matchAll(/<g filter="url\(#([^)]+)\)">\s*(<path[^>]*>)\s*<\/g>/g)]
  if (!dotGroup || !headGroup) throw new Error('a pin without its dot and head')
  const dotTag = dotGroup[2]
  if (attr(dotTag, 'fill') !== '#E96100') throw new Error('a pin whose first shape is not its orange dot')
  const dot = circle(attr(dotTag, 'd'))
  const ring = Number(attr(dotTag, 'stroke-width') ?? 0)
  const outer = dot.d + ring // the dot as seen: its fill and the outer half of its white ring

  // Places on one spot share its pin (Nour, 2026-12-20: Old Town and the bus station, one pin for both).
  const here = marks.filter((m) => Math.hypot(m.x - dot.cx, m.y - dot.cy) <= REACH)
  if (!here.length) throw new Error(`the pin at ${dot.cx.toFixed(0)}, ${dot.cy.toFixed(0)} stands on no place's mark: run scripts/take-region-roads.mjs with the pins first`)
  for (const mark of here) {
  if (taken.has(mark.id)) throw new Error(`two pins on ${mark.id}`)
  taken.add(mark.id)

  // The head and its drawing, cut to the head's shadow box.
  const headFilter = filters[headGroup[1]]
  const box = Object.fromEntries(['x', 'y', 'width', 'height'].map((k) => [k, Number(attr(headFilter.match(/<filter[^>]*>/)[0], k))]))
  const tipY = Math.max(...attr(headGroup[2], 'd').match(/-?\d*\.?\d+/g).map(Number).filter((_, i) => i % 2 === 1))
  const drawing = body.slice(body.indexOf(headGroup[0]) + headGroup[0].length).trim()
  writeFileSync(
    path.join(out, `${mark.id}.svg`),
    `<svg width="${box.width}" height="${box.height}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" fill="none" xmlns="http://www.w3.org/2000/svg">
<!-- ${path.basename(pinsFile)} (Nour, 2026-11-22): ${mark.id}'s pin head; written by scripts/take-region-pins.mjs -->
${headGroup[0]}
${drawing}
<defs>
${headFilter}
</defs>
</svg>
`,
  )

  // Where the head sits, in widths of the dot as seen; the dot's size against the mark's.
  rules.push(`.place-mark[data-member='${mark.id}'] {
  --pin-head: url('./pins/${mark.id}.svg');
  --pin-canvas: ${f(outer)};
  --pin-core: ${f((dot.d - ring) / outer)};
  --pin-x: ${f((box.x - dot.cx) / outer)};
  --pin-y: ${f((box.y - dot.cy) / outer)};
  --pin-w: ${f(box.width / outer)};
  --pin-h: ${f(box.height / outer)};
  --pin-tip: ${f((tipY - box.y) / box.height)};
  --pin-order: ${rules.length};
}`)
  console.log(`${mark.id.padEnd(22)} pin taken`)
  }
}

writeFileSync(
  path.join(root, 'src', 'ui', 'place-pins.css'),
  `/*
 * Generated by scripts/take-region-pins.mjs from ${path.basename(pinsFile)} — do not edit.
 * Which pin head each place wears, and where it sits against the mark's dot
 * (in the dot's widths). Drawn by src/ui/PlaceMarks.css.
 */
${rules.join('\n\n')}
`,
)
const without = marks.filter((m) => !taken.has(m.id)).map((m) => m.id)
if (without.length) console.log(`no pin (keeps its own point): ${without.join(', ')}`)
