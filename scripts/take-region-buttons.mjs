#!/usr/bin/env node
/**
 * Take the UI team's Region place cards into the place marks.
 *
 *   node scripts/take-region-buttons.mjs <buttons SVG>
 *
 * Nour's "location buttons" (2026-11-22): one card per place on the Region
 * picture's canvas, beside its pin — a white rounded card, the place's kind in
 * a cream circle, a thin orange rule, then the name over a car and the drive.
 * Run scripts/take-region-roads.mjs and scripts/take-region-pins.mjs first: the
 * cards are matched to the places by the marks those put on the pins' dots.
 *
 * The words in her cards are drawn as shapes, in English, and their figures are
 * a sample ("20 min . 17 km" on every card). So only the card's look and place
 * are taken: the name is the place's own word in the visitor's language, and the
 * drive is the measured one (src/ui/PlaceTrips.tsx).
 *
 * Writes:
 *   - assets/layers/L1.2-destinations-<id>.svg  the mark's name box becomes the
 *     card, where and as tall as she drew it; what joins the dot to it is her
 *     connector where she drew one, else a hidden line to the card's near edge.
 *     Then run `npm run layers`.
 *   - src/ui/buttons/<id>.svg  the kind's circle and drawing, with its shadow;
 *     src/ui/buttons/car.svg, and arrow.svg where a card points off the map.
 *   - src/ui/place-buttons.css  the card's proportions, in its own heights, and
 *     each place's circle, width and side. Drawn by src/ui/PlaceMarks.css.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const SAME = 0.5 // canvas px: every card is drawn alike, give or take rounding

const root = path.join(import.meta.dirname, '..')
const layers = path.join(root, 'assets', 'layers')
const out = path.join(root, 'src', 'ui', 'buttons')
const [buttonsFile] = process.argv.slice(2)
if (!buttonsFile) {
  console.error('Usage: node scripts/take-region-buttons.mjs <buttons SVG>')
  process.exit(1)
}
const svg = readFileSync(buttonsFile, 'utf8')
const canvasWidth = Number(svg.match(/<svg[^>]*\swidth="([\d.]+)"/)[1])

const f = (v) => +v.toFixed(4)
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]

/** The box of an absolute path (M L H V C Z): its points and handles. */
function pathBox(d) {
  let x = 0, y = 0
  const xs = [], ys = []
  for (const [, cmd, args] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
    const n = (args.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)
    if (cmd === 'H') for (const v of n) { x = v; xs.push(x); ys.push(y) }
    else if (cmd === 'V') for (const v of n) { y = v; xs.push(x); ys.push(y) }
    else for (let i = 0; i + 1 < n.length; i += 2) { x = n[i]; y = n[i + 1]; xs.push(x); ys.push(y) }
  }
  if (/[a-y]/.test(d.replace(/e-?\d/g, ''))) throw new Error('a path with relative steps: export it with absolute ones')
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}
const union = (boxes) => ({
  x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)),
  x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)),
})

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

// Every place mark's dot on the Region, on its overlay's canvas.
const marks = readdirSync(layers)
  .filter((file) => /^L1\.2-destinations-.+\.svg$/.test(file))
  .map((file) => {
    const text = readFileSync(path.join(layers, file), 'utf8')
    const t = groupTransform(text)
    const c = text.match(/<circle[^>]*>/)[0]
    return {
      id: file.replace(/^L1\.2-destinations-|\.svg$/g, ''),
      file,
      text,
      canvas: Number(text.match(/<svg[^>]*\swidth="([\d.]+)"/)[1]),
      x: Number(attr(c, 'cx')) * t.k + t.tx,
      y: Number(attr(c, 'cy')) * t.k + t.ty,
    }
  })

const filters = Object.fromEntries(
  [...svg.matchAll(/<filter id="([^"]+)"[\s\S]*?<\/filter>/g)].map(([text, id]) => [id, text]),
)

// The cards: each starts at its white card and runs to the next.
const body = svg.slice(0, svg.indexOf('<defs>'))
const starts = [...body.matchAll(/<rect [^>]*fill="white"\/>/g)]
if (!starts.length) throw new Error(`${buttonsFile}: no cards found`)
const links = [...body.slice(0, starts[0].index).matchAll(/<path[^>]*>/g)].map(([tag]) => tag)

const cards = starts.map((m, i) => {
  const rect = Object.fromEntries(['x', 'y', 'width', 'height', 'rx'].map((k) => [k, Number(attr(m[0], k))]))
  const chunk = body.slice(m.index + m[0].length, starts[i + 1]?.index ?? body.length)
  const icon = chunk.match(/<g filter="url\(#([^)]+)\)">[\s\S]*?<\/g>/)
  if (!icon) throw new Error(`the card at ${rect.x}, ${rect.y} has no kind's circle`)
  const iconCircle = icon[0].match(/<rect[^>]*>/)[0]
  const tags = [...chunk.slice(icon.index + icon[0].length).matchAll(/<path[^>]*>/g)].map(([tag]) => tag)
  const rule = tags.find((t) => attr(t, 'stroke') === '#E96100')
  const words = tags.filter((t) => attr(t, 'fill') === '#00527C')
  const car = tags.filter((t) => attr(t, 'stroke') === '#00527C')
  const arrow = tags.filter((t) => attr(t, 'fill') === '#E96100')
  if (!rule || words.length !== 2 || !car.length) throw new Error(`the card at ${rect.x}, ${rect.y} is not drawn as the others are`)
  return {
    rect,
    icon: { tag: icon[0], filter: filters[icon[1]], circle: iconCircle },
    rule: { box: pathBox(attr(rule, 'd')), width: Number(attr(rule, 'stroke-width')) },
    name: pathBox(attr(words[0], 'd')),
    trip: pathBox(attr(words[1], 'd')),
    car: { tags: car, box: union(car.map((t) => pathBox(attr(t, 'd')))), width: Number(attr(car[0], 'stroke-width')) },
    arrow: arrow.length ? { tags: arrow, box: union(arrow.map((t) => pathBox(attr(t, 'd')))) } : undefined,
  }
})

/** How far a point is from a card (zero inside it), and the card's nearest point. */
function reach(card, x, y) {
  const { x: cx, y: cy, width: w, height: h } = card.rect
  const nx = Math.min(Math.max(x, cx), cx + w), ny = Math.min(Math.max(y, cy), cy + h)
  return { d: Math.hypot(x - nx, y - ny), nx, ny }
}

// Each card to the place it stands beside: the pairing that keeps every card nearest its own dot.
const k = (mark) => canvasWidth / mark.canvas
let best = { sum: Infinity, pick: [] }
;(function pair(i, used, sum, pick) {
  if (sum >= best.sum) return
  if (i === cards.length) { best = { sum, pick: [...pick] }; return }
  marks.forEach((mark, j) => {
    if (used.has(j)) return
    used.add(j); pick.push(j)
    pair(i + 1, used, sum + reach(cards[i], mark.x * k(mark), mark.y * k(mark)).d, pick)
    used.delete(j); pick.pop()
  })
})(0, new Set(), 0, [])
if (best.pick.length !== cards.length) throw new Error('more cards than places')

// Every card is drawn alike: take its proportions from the first, and hold the rest to them.
const first = cards[0]
const H = first.rect.height
const at = (card) => ({
  radius: card.rect.rx,
  iconX: Number(attr(card.icon.filter.match(/<filter[^>]*>/)[0], 'x')) - card.rect.x,
  iconY: Number(attr(card.icon.filter.match(/<filter[^>]*>/)[0], 'y')) - card.rect.y,
  iconW: Number(attr(card.icon.filter.match(/<filter[^>]*>/)[0], 'width')),
  ruleX: card.rule.box.x0 - card.rect.x,
  ruleY: card.rule.box.y0 - card.rect.y,
  ruleH: card.rule.box.y1 - card.rule.box.y0,
  textX: card.car.box.x0 - card.car.width / 2 - card.rect.x,
  nameTop: card.name.y0 - card.rect.y,
  tripTop: card.trip.y0 - card.rect.y,
  tripBottom: card.trip.y1 - card.rect.y,
  carW: card.car.box.x1 - card.car.box.x0 + card.car.width,
  carGap: card.trip.x0 - (card.car.box.x1 + card.car.width / 2),
})
const look = at(first)
for (const card of cards) {
  if (Math.abs(card.rect.height - H) > SAME) throw new Error(`the card at ${card.rect.x}, ${card.rect.y} is another height`)
  for (const [key, v] of Object.entries(at(card))) {
    if (Math.abs(v - look[key]) > SAME) throw new Error(`the card at ${card.rect.x}, ${card.rect.y} differs in ${key}`)
  }
}
// The space after the words: the least any card leaves, and the narrowest card (a short name keeps that width).
const after = Math.min(...cards.filter((c) => !c.arrow).map((c) => c.rect.x + c.rect.width - Math.max(c.name.x1, c.trip.x1)))
const narrowest = Math.min(...cards.map((c) => c.rect.width))

mkdirSync(out, { recursive: true })
const header = (what) => `<!-- ${path.basename(buttonsFile)} (Nour, 2026-11-22): ${what}; written by scripts/take-region-buttons.mjs -->`

// The car, as drawn on the first card.
const carPad = first.car.width / 2
const carBox = first.car.box
writeFileSync(
  path.join(out, 'car.svg'),
  `<svg width="${f(carBox.x1 - carBox.x0 + 2 * carPad)}" height="${f(carBox.y1 - carBox.y0 + 2 * carPad)}" viewBox="${f(carBox.x0 - carPad)} ${f(carBox.y0 - carPad)} ${f(carBox.x1 - carBox.x0 + 2 * carPad)} ${f(carBox.y1 - carBox.y0 + 2 * carPad)}" fill="none" xmlns="http://www.w3.org/2000/svg">
${header('the car beside each drive')}
${first.car.tags.join('\n')}
</svg>
`,
)

const rules = []
const pointing = cards.find((c) => c.arrow)
if (pointing) {
  const a = pointing.arrow.box
  writeFileSync(
    path.join(out, 'arrow.svg'),
    `<svg width="${f(a.x1 - a.x0)}" height="${f(a.y1 - a.y0)}" viewBox="${f(a.x0)} ${f(a.y0)} ${f(a.x1 - a.x0)} ${f(a.y1 - a.y0)}" fill="none" xmlns="http://www.w3.org/2000/svg">
${header('the arrow on a card whose place is off the map')}
${pointing.arrow.tags.join('\n')}
</svg>
`,
  )
}

cards.forEach((card, i) => {
  const mark = marks[best.pick[i]]
  const s = k(mark)
  const dot = { x: mark.x * s, y: mark.y * s }
  const r = card.rect
  const left = r.x + r.width / 2 < dot.x // the card stands to the dot's left, so it keeps its right edge

  // The kind's circle and drawing, cut to its shadow's box.
  const fbox = Object.fromEntries(['x', 'y', 'width', 'height'].map((key) => [key, Number(attr(card.icon.filter.match(/<filter[^>]*>/)[0], key))]))
  writeFileSync(
    path.join(out, `${mark.id}.svg`),
    `<svg width="${fbox.width}" height="${fbox.height}" viewBox="${fbox.x} ${fbox.y} ${fbox.width} ${fbox.height}" fill="none" xmlns="http://www.w3.org/2000/svg">
${header(`${mark.id}'s kind`)}
${card.icon.tag}
<defs>
${card.icon.filter}
</defs>
</svg>
`,
  )

  // Her connector, where one ends at this card; else a line, never shown, to the card's near edge.
  const link = links.find((tag) => {
    const b = pathBox(attr(tag, 'd'))
    return Math.min(reach(card, b.x0, b.y1).d, reach(card, b.x1, b.y0).d, reach(card, b.x0, b.y0).d, reach(card, b.x1, b.y1).d) < card.rect.height
  })
  let pin
  if (link) {
    const pad = Number(attr(link, 'stroke-width') ?? 0) / 2
    const b = pathBox(attr(link, 'd'))
    pin = { x0: b.x0 - pad, y0: b.y0 - pad, x1: b.x1 + pad, y1: b.y1 + pad }
    const w = pin.x1 - pin.x0, h = pin.y1 - pin.y0
    const drawing = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(pin.x0)} ${f(pin.y0)} ${f(w)} ${f(h)}" preserveAspectRatio="none">${link.replace(/\/>$/, ' fill="none"/>')}</svg>`
    rules.push(`.place-mark[data-member='${mark.id}'] {
  --btn-link: url("data:image/svg+xml,${encodeURIComponent(drawing).replace(/'/g, '%27')}");
}`)
  } else {
    const near = reach(card, dot.x, dot.y)
    const t = 2 // a hairline: what the engine measures as the mark's pin
    pin = { x0: Math.min(dot.x, near.nx) - t, y0: Math.min(dot.y, near.ny) - t, x1: Math.max(dot.x, near.nx) + t, y1: Math.max(dot.y, near.ny) + t }
  }

  // The mark: its dot as it was, the join, and the card as the box the name sits in.
  const back = 1 / s
  const at = (v) => f(v * back)
  const circle = mark.text.match(/<!-- the place[^\n]*\n<circle[^>]*>/)?.[0] ?? mark.text.match(/<circle[^>]*>/)[0]
  const fill = attr(mark.text.match(/<circle[^>]*>/)[0], 'fill')
  writeFileSync(
    path.join(layers, mark.file),
    `<svg width="${mark.canvas}" height="${mark.text.match(/<svg[^>]*\sheight="([\d.]+)"/)[1]}" viewBox="${mark.text.match(/<svg[^>]*\sviewBox="([^"]+)"/)[1]}" fill="none" xmlns="http://www.w3.org/2000/svg">
${circle}
<!-- ${link ? 'her connector from the place to its card' : 'from the place to its card (not shown)'} (measured as the mark's pin) -->
<path d="M${at(pin.x0)} ${at(pin.y0)}H${at(pin.x1)}V${at(pin.y1)}H${at(pin.x0)}Z" fill="${fill}"/>
<!-- its card, where ${path.basename(buttonsFile)} draws it (it keeps its ${left ? 'right' : 'left'} edge); the map fits its width to the words -->
<rect x="${at(r.x)}" y="${at(r.y)}" width="${at(r.width)}" height="${at(r.height)}" rx="${at(r.rx)}" fill="${fill}"/>
</svg>
`,
  )

  rules.push(`.place-mark[data-member='${mark.id}'] {
  --btn-icon: url('./buttons/${mark.id}.svg');
  --btn-w: ${f(r.width / H)};
  --btn-keep-right: ${left ? 1 : 0};
  --btn-order: ${i};${card.arrow ? `\n  --btn-arrow: url('./buttons/arrow.svg');\n  --btn-arrow-w: ${f((card.arrow.box.x1 - card.arrow.box.x0) / H)};\n  --btn-arrow-h: ${f((card.arrow.box.y1 - card.arrow.box.y0) / H)};\n  --btn-arrow-gap: ${f((card.arrow.box.x0 - card.name.x1) / H)};\n  --btn-arrow-end: ${f((r.x + r.width - card.arrow.box.x1) / H)};` : ''}
}`)
  console.log(`${mark.id.padEnd(22)} card taken (${left ? 'left' : 'right'} of its pin${link ? ', with her connector' : ''})`)
})

const L = (v) => f(v / H)
writeFileSync(
  path.join(root, 'src', 'ui', 'place-buttons.css'),
  `/*
 * Generated by scripts/take-region-buttons.mjs from ${path.basename(buttonsFile)} — do not edit.
 * The place card's proportions, in heights of the card, and each place's kind,
 * drawn width and side. Drawn by src/ui/PlaceMarks.css.
 */
.place-mark {
  --btn-radius: ${L(look.radius)};
  --btn-icon-x: ${L(look.iconX)};
  --btn-icon-y: ${L(look.iconY)};
  --btn-icon-size: ${L(look.iconW)};
  --btn-rule-x: ${L(look.ruleX)};
  --btn-rule-y: ${L(look.ruleY)};
  --btn-rule-h: ${L(look.ruleH)};
  --btn-rule-w: ${L(first.rule.width)};
  --btn-text-x: ${L(look.textX)};
  --btn-name-top: ${L(look.nameTop)};
  --btn-trip-top: ${L(look.tripTop)};
  --btn-trip-bottom: ${L(look.tripBottom)};
  --btn-car-w: ${L(look.carW)};
  --btn-car-h: ${L(carBox.y1 - carBox.y0 + 2 * carPad)};
  --btn-car-gap: ${L(look.carGap)};
  --btn-after: ${L(after)};
  --btn-min-w: ${L(narrowest)};
  --btn-car: url('./buttons/car.svg');
}

${rules.join('\n\n')}
`,
)
const without = marks.filter((_, j) => !best.pick.includes(j)).map((m) => m.id)
if (without.length) console.log(`no card: ${without.join(', ')}`)
