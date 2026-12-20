#!/usr/bin/env node
/**
 * Take the UI team's Region roads into assets/layers/.
 *
 *   node scripts/take-region-roads.mjs <folder of road SVGs>
 *
 * Nour's "Basemap roads" (2026-11-18): one SVG per place, named after the
 * place, each drawn on the Region picture's own canvas. Each file is one road
 * (a path) and a dot where it leaves the site. The road's far end — the end
 * away from that dot — is the place.
 *
 * For each place in PLACES below this writes:
 *   - assets/layers/L1.3-connections-<id>.svg  the road exactly as Nour drew
 *     it — her line, her orange, her width, her dot at the site — scaled onto
 *     the picture;
 *   - assets/layers/L1.2-destinations-<id>.svg the place's mark — dot, dashed
 *     line, where the name starts — shaped as L1.2-destinations-medical-center.svg
 *     (read from it), its dot on the road's far end, its name on the side
 *     PLACES gives (a name near another runs the other way).
 *
 * A road on the map that has no file of Nour's (the Helipad's) keeps its line
 * and takes her roads' look, so every road matches (Nour, 2026-11-18: "orange,
 * like my files").
 *
 * Nothing is measured by hand: positions and the roads' look come from Nour's
 * files, the canvas from the Region picture's measured size, the marks' shape
 * from the marks already delivered. Then run `npm run layers` to emit them.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/**
 * Which file is which place, and which side its name runs.
 * `mark: false` keeps the mark already on the map (only the road is taken).
 * `beyond` marks a place past the picture's edge: its road ends in an arrow
 * (in the road's own look) pointing the way the road leaves the picture.
 * `room` keeps a mark at the picture's edge that many times its drawn height
 * clear of the edge, as the map shows the names larger than the artwork
 * draws them (src/ui/PlaceMarks.css); the marina's and airport's lines are
 * long so their names clear a neighbour's.
 * `line` lengthens a mark's dashed line, as a multiple of the model's, so its
 * name clears a neighbour's (the marina's clears Old Town's, which sits just
 * above it).
 */
const PLACES = [
  { file: 'Arrival Piazza road.svg', id: 'arrival-piazza', side: 'left' },
  { file: 'البوابة الفرعونية road.svg', id: 'pharaonic-gate', side: 'left' },
  { file: 'old town road.svg', id: 'old-town', side: 'right' },
  { file: 'Sahl Hashish Marina road.svg', id: 'new-marina', side: 'right', line: 2.4 },
  { file: 'Gardenia medical center road.svg', id: 'medical-center', side: 'right', mark: false },
  { file: 'Kite camp school road.svg', id: 'kite-camp', side: 'right' },
  { file: 'Sahl Hasheesh Medical Centre road.svg', id: 'sahl-hasheesh-medical', side: 'right' },
  { file: 'Hurghada International Airport road.svg', id: 'airport', side: 'right', beyond: true, line: 4.6, room: 3 },
  { file: 'Sand City Hurghada road.svg', id: 'sand-city', side: 'right' },
  { file: 'Senzo Mall hurghada road.svg', id: 'senzo-mall', side: 'right' },
  // Nour, 2026-12-20: the bus station stands on Old Town's spot (one pin for both), so its road is Old Town's, copied.
  { file: 'Bus station road.svg', id: 'bus-station', side: 'right' },
  { file: 'Banque Misr road.svg', id: 'banque-misr', side: 'right' },
]

const root = path.join(import.meta.dirname, '..')
const layers = path.join(root, 'assets', 'layers')
/*
 * --roads-only (2026-11-23): write the roads alone. The marks are now written
 * by scripts/take-region-pins.mjs and take-region-buttons.mjs, which keep each
 * mark's dot; this is the way to run it once the places have their pins.
 */
const ROADS_ONLY = process.argv.includes('--roads-only')
const [source, pinsFile] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
if (!source) {
  console.error('Usage: node scripts/take-region-roads.mjs <folder of road SVGs> [<pins SVG>]')
  process.exit(1)
}

/**
 * Nour's "Location Pins" (2026-11-22, optional second argument): one pin per
 * place, drawn on the same canvas, each standing on an orange dot that is the
 * place's exact spot. A place with a pin near its road's end has its mark on
 * the pin's dot, and its road runs on from its drawn end to that dot.
 */
const PIN_REACH = 200 // how far (canvas px) a pin's dot may be from its road's end and still be that place's
const pinDots = pinsFile
  ? [...readFileSync(pinsFile, 'utf8').matchAll(/<path d="([^"]+)" fill="#E96100"/g)].map(([, d]) => {
      const n = d.match(/-?\d*\.?\d+/g).map(Number)
      const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1)
      return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
    })
  : []

// The Region picture's measured size: the canvas every Region overlay is drawn on.
const frame = JSON.parse(readFileSync(path.join(root, 'project', 'data', 'frames.json'), 'utf8')).region
const W = frame.width
const H = frame.height

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`))
  if (!m) throw new Error(`no ${name} in ${tag.slice(0, 60)}…`)
  return m[1]
}
const num = (tag, name) => Number(attr(tag, name))

/** The overall scale and offset of an overlay's nested `translate()`/`scale()` groups. */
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

/** Every absolute point a path passes through (the files use M L H V C). */
function points(d) {
  const toks = d.match(/[MLCHVZ]|-?\d*\.?\d+(?:e-?\d+)?/gi)
  const out = []
  let cmd, x = 0, y = 0, i = 0
  while (i < toks.length) {
    const t = toks[i]
    if (/[a-z]/i.test(t)) {
      if (t !== t.toUpperCase()) throw new Error(`relative path command ${t}: export with absolute coordinates`)
      cmd = t; i++; continue
    }
    if (cmd === 'M' || cmd === 'L') { x = +toks[i]; y = +toks[i + 1]; i += 2 }
    else if (cmd === 'C') { x = +toks[i + 4]; y = +toks[i + 5]; i += 6 }
    else if (cmd === 'H') { x = +toks[i]; i += 1 }
    else if (cmd === 'V') { y = +toks[i]; i += 1 }
    else throw new Error(`unexpected path command ${cmd}`)
    out.push([x, y])
  }
  return out
}

/** How many arrows stand along a road to a place beyond the picture, besides the one at its end (Nour, 2026-11-23: "three is enough"). */
const ARROWS = 3

/** A path as a fine line of points, its curves followed (M L H V C, absolute). */
function trace(d) {
  const toks = d.match(/[MLCHVZ]|-?\d*\.?\d+(?:e-?\d+)?/gi)
  const out = []
  let cmd, x = 0, y = 0, i = 0
  while (i < toks.length) {
    const t = toks[i]
    if (/[a-z]/i.test(t)) { cmd = t.toUpperCase(); i++; continue }
    if (cmd === 'M' || cmd === 'L') { x = +toks[i]; y = +toks[i + 1]; i += 2; out.push([x, y]) }
    else if (cmd === 'H') { x = +toks[i]; i += 1; out.push([x, y]) }
    else if (cmd === 'V') { y = +toks[i]; i += 1; out.push([x, y]) }
    else if (cmd === 'C') {
      const [x1, y1, x2, y2, x3, y3] = toks.slice(i, i + 6).map(Number)
      for (let k = 1; k <= 24; k++) {
        const s = k / 24, u = 1 - s
        out.push([u * u * u * x + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s * s * s * x3, u * u * u * y + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y3])
      }
      x = x3; y = y3; i += 6
    } else throw new Error(`unexpected path command ${cmd}`)
  }
  return out
}

/** The point a given distance along a line of points (held to its ends). */
function pointAt(line, at) {
  let walked = 0
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const step = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (walked + step >= at && step > 0) {
      const t = Math.max(0, (at - walked) / step)
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    }
    walked += step
  }
  return line[line.length - 1]
}

// ── The marks' shape, read from what is already delivered ────────────────────
// (Not read with --roads-only, which writes no marks.)
function readMarkModel() {
  const markModel = readFileSync(path.join(layers, 'L1.2-destinations-medical-center.svg'), 'utf8')
  const mt = groupTransform(markModel)
  const mDot = markModel.match(/<circle[^>]*>/)[0]
  const mLine = markModel.match(/<path[^>]*>/)[0]
  const mName = markModel.match(/<rect[^>]*>/)[0]
  const cx = num(mDot, 'cx'), cy = num(mDot, 'cy')
  const [l1, l2] = points(attr(mLine, 'd').replace(/Z/g, ''))
  const lineYs = points(attr(mLine, 'd').replace(/Z/g, '')).map((p) => p[1])
  // The model's name runs right: every offset below is to the right of its dot.
  const model = {
    colour: attr(mDot, 'fill'),
    dotR: num(mDot, 'r') * mt.k,
    lineFrom: (l1[0] - cx) * mt.k,
    lineTo: (l2[0] - cx) * mt.k,
    lineTop: (Math.min(...lineYs) - cy) * mt.k,
    lineBottom: (Math.max(...lineYs) - cy) * mt.k,
    nameX: (num(mName, 'x') - cx) * mt.k,
    nameY: (num(mName, 'y') - cy) * mt.k,
    nameW: num(mName, 'width') * mt.k,
    nameH: num(mName, 'height') * mt.k,
    nameRx: num(mName, 'rx') * mt.k,
  }
  if (model.lineFrom <= 0) throw new Error('the model mark must run its name to the right')
  return model
}
const MARK = ROADS_ONLY ? undefined : readMarkModel()

/** The mark's box (dot, line, name start) around a point, for a name running `side`. */
function markBox([x, y], side, room = 1) {
  const s = side === 'left' ? -1 : 1
  const xs = [x - MARK.dotR, x + MARK.dotR, x + s * MARK.lineTo, x + s * (MARK.nameX + MARK.nameW)]
  const mid = MARK.nameY + MARK.nameH / 2, half = (MARK.nameH / 2) * room
  const ys = [y - MARK.dotR, y + MARK.dotR, y + mid - half, y + mid + half]
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}
const fits = (p, side, room) => {
  const b = markBox(p, side, room)
  return b.x0 >= 0 && b.y0 >= 0 && b.x1 <= W && b.y1 <= H
}
/**
 * The place's end of the road, or — when the road runs to the picture's edge
 * (the place lies beyond it) — the first point back along the road where the
 * whole mark is on the picture. `line` runs from the place towards the site.
 */
function fitOnPicture(line, side, room) {
  if (fits(line[0], side, room)) return line[0]
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
    for (let t = 1; t <= steps; t++) {
      const p = [a[0] + ((b[0] - a[0]) * t) / steps, a[1] + ((b[1] - a[1]) * t) / steps]
      if (fits(p, side, room)) return p
    }
  }
  throw new Error('no point on the road leaves room for the mark')
}

const f = (v) => +v.toFixed(2)

/**
 * With --roads-only, a pinned place's dot alone is put on its pin (Nour, 2026-12-20: the
 * marina moved, and the bus station and Banque Misr are new): the rest of its mark is
 * written by scripts/take-region-buttons.mjs, which keeps this dot. The dot is drawn as
 * the places' dots already are (Old Town's, read).
 */
function placeDot(place, at, where) {
  const file = path.join(layers, `L1.2-destinations-${place.id}.svg`)
  const model = readFileSync(path.join(layers, 'L1.2-destinations-old-town.svg'), 'utf8').match(/<circle[^>]*>/)[0]
  const dot = `<!-- the place (${place.id}): ${where} -->\n${model.replace(/\scx="[^"]*"/, ` cx="${f(at[0])}"`).replace(/\scy="[^"]*"/, ` cy="${f(at[1])}"`)}`
  const text = existsSync(file) ? readFileSync(file, 'utf8') : `${head}\n</svg>\n`
  const was = /<!-- the place[^\n]*\n<circle[^>]*>/
  writeFileSync(file, was.test(text) ? text.replace(was, dot) : text.replace(/<\/svg>\n?$/, `${dot}\n</svg>\n`))
}

/** Writes a place's mark: its dot at `at`, the dashed line, then where its name starts. */
function writeMark(place, at, where) {
  // The mark: dot on the road's end, dashed line, then where the name starts.
  const s = place.side === 'left' ? -1 : 1
  const longer = ((place.line ?? 1) - 1) * (MARK.lineTo - MARK.lineFrom)
  const x1 = at[0] + s * MARK.lineFrom, x2 = at[0] + s * (MARK.lineTo + longer)
  const nameX = s > 0 ? at[0] + MARK.nameX + longer : at[0] - MARK.nameX - MARK.nameW - longer
  const mark = `${head}
<!-- the place (${place.id}): ${where} -->
<circle cx="${f(at[0])}" cy="${f(at[1])}" r="${f(MARK.dotR)}" fill="${MARK.colour}"/>
<!-- the dashed line to its name (measured as the mark's pin) -->
<path d="M${f(Math.min(x1, x2))} ${f(at[1] + MARK.lineTop)}H${f(Math.max(x1, x2))}V${f(at[1] + MARK.lineBottom)}H${f(Math.min(x1, x2))}Z" fill="${MARK.colour}"/>
<!-- where the name starts (it runs ${place.side}); the map sizes it to the words -->
<rect x="${f(nameX)}" y="${f(at[1] + MARK.nameY)}" width="${f(MARK.nameW)}" height="${f(MARK.nameH)}" rx="${f(MARK.nameRx)}" fill="${MARK.colour}"/>
</svg>
`
  writeFileSync(path.join(layers, `L1.2-destinations-${place.id}.svg`), mark)
  console.log(`${place.id.padEnd(22)} at ${f(at[0])}, ${f(at[1])}  name ${place.side}`)
}
let LOOK // Nour's roads' look, read from the first of her files
const head = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">`

const reached = []
for (const place of PLACES.filter((p) => p.road !== false)) {
  const svg = readFileSync(path.join(source, place.file), 'utf8')
  const sw = Number(svg.match(/<svg[^>]*\swidth="([\d.]+)"/)[1])
  const sh = Number(svg.match(/<svg[^>]*\sheight="([\d.]+)"/)[1])
  // Nour's canvas is the picture's size rounded; scale onto the picture exactly.
  const sx = W / sw, sy = H / sh
  if (Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) throw new Error(`${place.file}: canvas ${sw}×${sh} is not the Region's ${W}×${H}`)
  const p = svg.match(/<path[^>]*>/)[0]
  const c = svg.match(/<circle[^>]*>/)[0]
  const d = attr(p, 'd')
  const pts = points(d)
  const site = [num(c, 'cx'), num(c, 'cy')]
  const dist = (q) => Math.hypot(q[0] - site[0], q[1] - site[1])
  const first = pts[0], last = pts[pts.length - 1]
  const far = dist(first) > dist(last) ? first : last
  const near = far === first ? last : first
  const line = (far === first ? pts : [...pts].reverse()).map((q) => [q[0] * sx, q[1] * sy])
  const pin = pinDots
    .map((q) => ({ q, gap: Math.hypot(q[0] - line[0][0], q[1] - line[0][1]) }))
    .sort((a, b) => a.gap - b.gap)[0]
  const pinned = pin && pin.gap <= PIN_REACH ? pin.q : null
  if (pinned) reached.push(pinned)
  if (pinned && !ROADS_ONLY && !fits(pinned, place.side, place.room)) throw new Error(`${place.id}: its pin leaves no room for its name on the picture`)
  const at = pinned ?? (ROADS_ONLY ? line[0] : fitOnPicture(line, place.side, place.room))
  if (pinned) console.log(`  ${place.id}: on its pin, ${f(pin.gap)} px from its road's drawn end; the road runs on to it`)
  else if (at[0] !== line[0][0] || at[1] !== line[0][1]) {
    console.log(`  ${place.id}: its road runs off the picture's edge; the mark sits where it first fits, ${f(Math.hypot(at[0] - line[0][0], at[1] - line[0][1]))} px back along the road`)
  }

  // The road: Nour's line and dot as she drew them, scaled onto the picture.
  let arrow = ''
  if (place.beyond) {
    // An arrowhead in the road's own look, its tip at `tip`, pointing along (ux, uy): four of its widths long.
    const w = num(p, 'stroke-width'), L = w * 4, half = w * 2.2
    const arrowhead = (tip, ux, uy) => {
      const back = [tip[0] - ux * L, tip[1] - uy * L]
      const a = [back[0] - uy * half, back[1] + ux * half], b = [back[0] + uy * half, back[1] - ux * half]
      return `
<path d="M${f(tip[0])} ${f(tip[1])}L${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}Z" fill="${attr(p, 'stroke')}" stroke="${attr(p, 'stroke')}" stroke-width="${f(w / 2)}" stroke-linejoin="round"/>`
    }
    // At the end: pointing from the road's last turn to its end.
    const [tip, from] = [far, (far === first ? pts[1] : pts[pts.length - 2])]
    const len = Math.hypot(tip[0] - from[0], tip[1] - from[1])
    arrow = arrowhead(tip, (tip[0] - from[0]) / len, (tip[1] - from[1]) / len)
    /*
     * And along the way (Nour, 2026-11-23: "arrows along the airport's road, not
     * one"; then "three is enough"): ARROWS arrowheads, spread evenly along
     * the road from the site out, each pointing the way the road runs there,
     * towards the place.
     */
    const way = trace(d)
    const out = dist(way[0]) > dist(way[way.length - 1]) ? [...way].reverse() : way
    let total = 0
    for (let i = 1; i < out.length; i++) total += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])
    for (let n = 1; n <= ARROWS; n++) {
      const along = (total * n) / (ARROWS + 1)
      // The way the road runs here, read over an arrow's length so a bend does not twist it.
      const ahead = pointAt(out, along + L / 2), behind = pointAt(out, along - L / 2)
      const l = Math.hypot(ahead[0] - behind[0], ahead[1] - behind[1])
      arrow += arrowhead(ahead, (ahead[0] - behind[0]) / l, (ahead[1] - behind[1]) / l)
    }
  }
  // A pinned place's road runs on, straight, from its drawn end to the pin's dot.
  let roadTag = p
  if (pinned) {
    const [px, py] = [f(pinned[0] / sx), f(pinned[1] / sy)]
    const d2 = far === last ? `${d}L${px} ${py}` : d.replace(/^Ms*/, `M${px} ${py}L`)
    roadTag = p.replace(` d="${d}"`, ` d="${d2}"`)
  }
  const road = `${head}
<!-- ${place.file} (Nour, 2026-11-18): the road from the site to ${place.id}${place.beyond ? ', which lies beyond the picture' : ''} -->
<g transform="scale(${sx} ${sy})">
${roadTag}${arrow}
${c}
</g>
</svg>
`
  writeFileSync(path.join(layers, `L1.3-connections-${place.id}.svg`), road)
  LOOK ??= {
    stroke: attr(p, 'stroke'), width: num(p, 'stroke-width'),
    dotR: num(c, 'r'), dotFill: attr(c, 'fill'), dotStroke: attr(c, 'stroke'), dotStrokeWidth: num(c, 'stroke-width'),
  }
  if (ROADS_ONLY) {
    if (pinned) placeDot(place, pinned, `its pin's dot in ${path.basename(pinsFile)}`)
    console.log(`${place.id.padEnd(22)} road taken`)
    continue
  }
  if (place.mark === false && !pinned) {
    console.log(`${place.id.padEnd(22)} road taken (mark kept)`)
    continue
  }

  writeMark(place, at, pinned ? `its pin's dot in ${path.basename(pinsFile)}` : `the far end of its road in ${place.file}`)
}

// A place with no road yet stands on a pin no road reaches, one each, in the order PLACES lists them.
const unreached = pinDots.filter((q) => !reached.some((r) => r === q))
const roadless = PLACES.filter((p) => p.road === false)
if (roadless.length) {
  if (unreached.length !== roadless.length) throw new Error(`${roadless.length} places without a road, ${unreached.length} pins no road reaches`)
  roadless.forEach((place, i) => (ROADS_ONLY ? placeDot : writeMark)(place, unreached[i], `its pin's dot in ${path.basename(pinsFile)}; no road yet`))
}

// Any other road on the Region (one Nour sent no file for) keeps its line and
// takes her roads' look; its width and dot are converted into its own groups'
// scale, so it draws as wide as hers.
const taken = new Set(PLACES.map((p) => `L1.3-connections-${p.id}.svg`))
for (const file of readdirSync(layers).filter((f) => f.startsWith('L1.3-connections-') && !taken.has(f))) {
  const full = path.join(layers, file)
  const svg = readFileSync(full, 'utf8')
  const { k } = groupTransform(svg)
  const restyled = svg
    .replace(/<path[^>]*>/, (tag) => tag
      .replace(/\sstroke="[^"]*"/, ` stroke="${LOOK.stroke}"`)
      .replace(/\sstroke-width="[^"]*"/, ` stroke-width="${f(LOOK.width / k)}"`))
    .replace(/<circle[^>]*>/, (tag) => tag
      .replace(/\sr="[^"]*"/, ` r="${f(LOOK.dotR / k)}"`)
      .replace(/\sfill="[^"]*"/, ` fill="${LOOK.dotFill}"`)
      .replace(/\sstroke="[^"]*"/, ` stroke="${LOOK.dotStroke}"`)
      .replace(/\sstroke-width="[^"]*"/, ` stroke-width="${f(LOOK.dotStrokeWidth / k)}"`))
  writeFileSync(full, restyled)
  console.log(`${file.padEnd(40)} restyled to Nour's roads' look`)
}
