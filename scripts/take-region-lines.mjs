#!/usr/bin/env node
/**
 * Take Nour's lines from each Region place to its circle (2026-12-20).
 *
 *   node scripts/take-region-lines.mjs "assets/pins/Location Lines.svg"
 *
 * Each line starts on a place's dot, runs straight or turns once, and ends where the
 * place's circle stands. So the line also says where the card goes: its round end, which
 * is the circle, meets the line's end, and it opens away from the dot. Run it after
 * scripts/take-region-buttons.mjs (it moves the cards that one placed), then `npm run layers`.
 *
 * Writes:
 *   - assets/layers/L1.2-destinations-<id>.svg  the line's box and the card, moved
 *   - src/ui/place-links.css  each line as drawn, the side its card opens to, and the
 *     point of the card that meets the line. Drawn by src/ui/place-lines.css.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const layers = path.join(root, 'assets', 'layers')
const [linesFile] = process.argv.slice(2)
if (!linesFile) {
  console.error('Usage: node scripts/take-region-lines.mjs <lines SVG>')
  process.exit(1)
}
const svg = readFileSync(linesFile, 'utf8')
const canvas = Number(svg.match(/<svg[^>]*\swidth="([\d.]+)"/)[1])
const f = (v) => +v.toFixed(4)
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]

// The card's proportions, in its own heights (scripts/take-region-buttons.mjs).
const look = readFileSync(path.join(root, 'src', 'ui', 'place-buttons.css'), 'utf8')
const part = (name) => Number(look.match(new RegExp(`--btn-${name}: ([\\d.]+);`))[1])
/** From the card's round end to its circle's middle. */
const ROUND = part('icon-x') + part('icon-size') / 2

/** Every point of a line's dashes (M L H V, absolute). */
function points(d) {
  const out = []
  let x = 0, y = 0
  for (const [, cmd, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (args.match(/-?\d*\.?\d+/g) ?? []).map(Number)
    if (cmd === 'H') for (const v of n) out.push([(x = v), y])
    else if (cmd === 'V') for (const v of n) out.push([x, (y = v)])
    else if (cmd === 'M' || cmd === 'L') for (let i = 0; i < n.length; i += 2) out.push([(x = n[i]), (y = n[i + 1])])
    else throw new Error(`a line drawn with ${cmd}: only straight steps are read`)
  }
  return out
}
/*
 * Drawn in dashes (Nour, 2026-12-20, after trying them unbroken), HEAVIER than in her file,
 * with the gap kept open: at that weight her own dashes' round ends would meet. DASHED
 * false draws the same route unbroken, at her file's own weight.
 */
const DASHED = true
const HEAVIER = DASHED ? 1.4 : 1
const DASH = 1.7 // a dash and a gap, each in the line's own widths
const GAP = 0.8
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

const marks = readdirSync(layers)
  .filter((file) => /^L1\.2-destinations-.+\.svg$/.test(file))
  .map((file) => {
    const text = readFileSync(path.join(layers, file), 'utf8')
    const dot = text.match(/<circle[^>]*>/)[0]
    const k = canvas / Number(text.match(/<svg[^>]*\swidth="([\d.]+)"/)[1])
    return { id: file.replace(/^L1\.2-destinations-|\.svg$/g, ''), file, text, k, dot: [Number(attr(dot, 'cx')) * k, Number(attr(dot, 'cy')) * k], r: Number(attr(dot, 'r')) * k }
  })

// Each line to a place: the one whose dot an end of it lies on.
const taken = new Map()
for (const [tag] of svg.matchAll(/<path[^>]*>/g)) {
  const pts = points(attr(tag, 'd'))
  const reach = marks.map((m) => ({ m, near: Math.min(...pts.map((p) => far(p, m.dot))) })).sort((a, b) => a.near - b.near)[0]
  // Past a dot, its ring and a little room (the marina's starts there): the line serves no place.
  if (reach.near > 4 * reach.m.r) {
    console.log(`a line at ${pts[0].join(', ')} starts on no place (${Math.round(reach.near)} px from ${reach.m.id}): left out`)
    continue
  }
  const held = taken.get(reach.m.file) ?? []
  taken.set(reach.m.file, [...held, { tag, pts, m: reach.m }])
}

/*
 * Two places on one spot (Old Town and the bus station) have two lines from one dot: each
 * goes to the card nearer its end.
 */
const cardOf = (m) => {
  const rect = m.text.match(/<rect[^>]*>/)[0]
  const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((n) => Number(attr(rect, n)) * m.k)
  return { rect, x, y, w, h }
}
const pairs = []
for (const lines of taken.values()) {
  const spot = marks.filter((m) => far(m.dot, lines[0].m.dot) < m.r)
  if (spot.length < lines.length) throw new Error(`${lines.length} lines from ${spot.map((m) => m.id).join(', ')}`)
  const endOf = ({ pts, m }) => pts.reduce((a, p) => (far(p, m.dot) > far(a, m.dot) ? p : a))
  if (spot.length === 1) pairs.push({ m: spot[0], line: lines[0], end: endOf(lines[0]) })
  else {
    const high = [...spot].sort((a, b) => cardOf(a).y - cardOf(b).y)
    ;[...lines].sort((a, b) => endOf(a)[1] - endOf(b)[1]).forEach((line, i) => pairs.push({ m: high[i], line, end: endOf(line) }))
  }
}

const rules = []
for (const { m, line, end } of pairs.sort((a, b) => a.m.id.localeCompare(b.m.id))) {
  const { tag, pts } = line
  const card = cardOf(m)
  const width = Number(attr(tag, 'stroke-width')) * HEAVIER
  const pad = width / 2
  // The route: from the dot's end, round the one corner it may turn, to the circle.
  let start = pts.reduce((a, p) => (far(p, m.dot) < far(a, m.dot) ? p : a))
  // Drawn to begin off its dot, with a gap: taken back to the dot's edge, along its own way.
  if (far(start, m.dot) > 2 * m.r) {
    const upright = Math.abs(start[0] - m.dot[0]) < Math.abs(start[1] - m.dot[1])
    start = upright ? [start[0], m.dot[1] + Math.sign(start[1] - m.dot[1]) * m.r] : [m.dot[0] + Math.sign(start[0] - m.dot[0]) * m.r, start[1]]
    pts.push(start)
  }
  // Straight: level, upright, or slanting with every dash on the one line from dot to end.
  const off = (p) => Math.abs((end[0] - start[0]) * (start[1] - p[1]) - (start[0] - p[0]) * (end[1] - start[1])) / far(start, end)
  const straight = Math.abs(start[0] - end[0]) < 1 || Math.abs(start[1] - end[1]) < 1 || pts.every((p) => off(p) < 1.5)
  const corner = straight ? undefined : [[start[0], end[1]], [end[0], start[1]]].find((c) => pts.some((p) => far(p, c) < 1))
  if (!straight && !corner) throw new Error(`${m.id}: its line turns more than once`)
  const route = corner ? [start, corner, end] : [start, end]
  const length = route.slice(1).reduce((sum, p, i) => sum + far(p, route[i]), 0)
  // Whole dashes, so it ends on one where it meets the circle.
  const steps = Math.round((length + GAP * width) / ((DASH + GAP) * width))
  const gap = (length - steps * DASH * width) / (steps - 1)
  // A round end adds half a width at each side of a dash.
  const drawn = `<path d="M${route.map((p) => p.map(f).join(' ')).join('L')}" stroke="${attr(tag, 'stroke')}" stroke-width="${f(width)}" stroke-linecap="round" stroke-linejoin="round"${DASHED ? ` stroke-dasharray="${f((DASH - 1) * width)} ${f(gap + width)}" stroke-dashoffset="${f(-width / 2)}"` : ''} fill="none"/>`
  // Which way the last stretch runs: from the corner, or all the way from the dot.
  const last = corner ?? start
  const down = Math.abs(end[0] - last[0]) < Math.abs(end[1] - last[1])
  // A line straight up or down leans to neither side: its card opens right.
  const left = end[0] < m.dot[0] - m.r
  const round = ROUND * card.h
  const y = down ? (end[1] > last[1] ? end[1] : end[1] - card.h) : end[1] - card.h / 2
  const near = down ? (left ? end[0] + round : end[0] - round) : end[0]
  const x = left ? near - card.w : near

  // The line's box, with room round it so a thin straight line is never rounded away.
  const room = card.h / 4
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const box = [Math.min(...xs) - pad - room, Math.min(...ys) - pad - room, Math.max(...xs) + pad + room, Math.max(...ys) + pad + room]
  const at = (v) => f(v / m.k)
  const rect = card.rect.replace(/\sx="[^"]*"/, ` x="${at(x)}"`).replace(/\sy="[^"]*"/, ` y="${at(y)}"`)
  const text = m.text
    .replace(/<path d="[^"]*"/, `<path d="M${at(box[0])} ${at(box[1])}H${at(box[2])}V${at(box[3])}H${at(box[0])}Z"`)
    .replace(/<!-- [^\n]*\(measured as the mark's pin\) -->/, "<!-- her line from the place to its circle, Location Lines.svg (measured as the mark's pin) -->")
    .replace(/<!-- its card[^\n]*-->/, `<!-- its card, its round end where her line ends (it keeps its ${left ? 'right' : 'left'} edge); the map fits its width to the words -->`)
    .replace(card.rect, rect)
  writeFileSync(path.join(layers, m.file), text)

  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(box[0])} ${f(box[1])} ${f(box[2] - box[0])} ${f(box[3] - box[1])}" preserveAspectRatio="none">${drawn}</svg>`
  const across = down ? `${f(ROUND)} * var(--h)` : '0px'
  rules.push(`.place-mark.place-mark[data-member='${m.id}'] {
  --btn-link: url("data:image/svg+xml,${encodeURIComponent(drawing).replace(/'/g, '%27')}");
  --btn-keep-right: ${left ? 1 : 0};
}

.place-mark.place-mark[data-member='${m.id}'] .place-mark__pill {
  --btn-meet: calc(${left ? '100% - ' : ''}${across}) ${down ? (end[1] > last[1] ? '0%' : '100%') : '50%'};
}`)
  console.log(`${m.id.padEnd(22)} line taken, card ${down ? 'below its end, ' : ''}opening ${left ? 'left' : 'right'}`)
}

writeFileSync(
  path.join(root, 'src', 'ui', 'place-links.css'),
  `/*
 * Generated by scripts/take-region-lines.mjs from ${path.basename(linesFile)} — do not edit.
 * Each place's line as drawn, the side its card opens to, and the point of the card
 * that meets the line (--btn-meet). Drawn by src/ui/place-lines.css.
 */
${rules.join('\n\n')}
`,
)
const without = marks.filter((m) => !pairs.some((p) => p.m === m)).map((m) => m.id)
if (without.length) console.log(`no line: ${without.join(', ')}`)
