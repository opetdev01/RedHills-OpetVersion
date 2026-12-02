/**
 * Each flat's name on the plans stands in a fairly empty spot of its flat (Nour,
 * 2026-12-01: "put the unit's name somewhere fairly empty, so it doesn't hide the
 * plan's lines").
 *
 * The engine sets a flat's label at the point deepest inside its outline, which knows
 * nothing of the drawing, so it often lands on furniture and walls. Here the plan's own
 * picture is read once per floor: inside each flat's outline the label's box is slid
 * about, and the place where it covers the fewest drawn lines, wholly inside the flat,
 * is kept, the engine's point winning a near tie. The label is moved there by the CSS
 * `translate` property, which adds to the engine's own transform, so the engine still
 * places it, sizes it and zooms it; only the spot moves. Nothing is typed: the drawing,
 * the outlines and the label's size are all read as they are.
 */
import { busyFor, onPage } from './page-watch.ts'

const PLANS = '.floor-plans'
const OUTLINES = 'svg.scene-floor-plan__outlines'
const PICTURE = 'img.scene-floor-plan__picture'
const LABEL = '.scene-floor-plan__label'
/** A drawn line: a pixel this dark and this solid. */
const DARK = 200
const SOLID = 40
/** What a spot outside the flat costs, against one drawn pixel. */
const OUTSIDE = 6
/** How much the engine's own point is preferred, per plan pixel of distance. */
const NEAR = 0.05
/** Room kept round the label, in screen pixels. */
const ROOM = 4
/** The least room between two labels, in screen pixels. */
const GAP = 3

type Ink = { width: number; height: number; dark: Uint8Array }
/** A spot, and whether the box there lies inside its flat (all but a sliver). */
type Spot = { x: number; y: number; inside: boolean }
/** The share of a box that may lie past its flat's outline, and still count as inside. */
const SLIVER = 0.03

const inks = new Map<string, Ink | 'loading'>()
const spots = new Map<string, Spot>()
/** Each flat's last spot found, whatever its size: kept while the visitor zooms, so no search runs mid-zoom. */
const lastSpot = new Map<string, Spot>()
/** When the visitor last zoomed or dragged the plan; a search waits until they have stopped a moment. */
let movedAt = 0
const QUIET_MS = 200
const moved = new WeakMap<HTMLElement, { x: number; y: number }>()
/** A label given its name (plan-status-word.ts): its size with the name, in screen pixels. */
const named = new WeakMap<HTMLElement, { width: number; height: number }>()

function inkOf(src: string): Ink | undefined {
  const known = inks.get(src)
  if (known === 'loading') return undefined
  if (known) return known
  inks.set(src, 'loading')
  const image = new Image()
  image.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
    const dark = new Uint8Array(canvas.width * canvas.height)
    for (let at = 0; at < dark.length; at++) {
      const r = data[at * 4] ?? 0, g = data[at * 4 + 1] ?? 0, b = data[at * 4 + 2] ?? 0, a = data[at * 4 + 3] ?? 0
      dark[at] = a > SOLID && 0.299 * r + 0.587 * g + 0.114 * b < DARK ? 1 : 0
    }
    inks.set(src, { width: canvas.width, height: canvas.height, dark })
    again()
  }
  image.src = src
  return undefined
}

/**
 * The best centre for a box of w × h plan units inside the flat drawn by `d`, near
 * (nearX, nearY): the fewest drawn pixels under it, outside the flat counting heavily.
 */
function bestSpot(ink: Ink, view: DOMRect, d: string, w: number, h: number, nearX: number, nearY: number): Spot | undefined {
  // Plan units to the picture's pixels.
  const sx = ink.width / view.width
  const sy = ink.height / view.height
  const path = new Path2D(d)
  const probe = document.createElement('canvas').getContext('2d')
  if (!probe) return undefined
  // The flat's box, in the picture's pixels, from its outline's points.
  const numbers = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number)
  if (numbers.length < 4) return undefined
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let at = 0; at + 1 < numbers.length; at += 2) {
    const x = numbers[at] ?? 0, y = numbers[at + 1] ?? 0
    x0 = Math.min(x0, x); x1 = Math.max(x1, x)
    y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  const left = Math.max(0, Math.floor((x0 - view.x) * sx))
  const top = Math.max(0, Math.floor((y0 - view.y) * sy))
  const right = Math.min(ink.width, Math.ceil((x1 - view.x) * sx))
  const bottom = Math.min(ink.height, Math.ceil((y1 - view.y) * sy))
  const cols = right - left
  const rows = bottom - top
  if (cols <= 0 || rows <= 0) return undefined
  // A running sum of each pixel's cost, to cost any box in four reads.
  const sum = new Float64Array((cols + 1) * (rows + 1))
  const out = new Float64Array((cols + 1) * (rows + 1))
  for (let row = 0; row < rows; row++) {
    let line = 0
    let away = 0
    for (let col = 0; col < cols; col++) {
      const px = left + col, py = top + row
      const inside = probe.isPointInPath(path, (px + 0.5) / sx + view.x, (py + 0.5) / sy + view.y)
      line += inside ? (ink.dark[py * ink.width + px] ?? 0) : OUTSIDE
      if (!inside) away++
      out[(row + 1) * (cols + 1) + col + 1] = (out[row * (cols + 1) + col + 1] ?? 0) + away
      sum[(row + 1) * (cols + 1) + col + 1] = (sum[row * (cols + 1) + col + 1] ?? 0) + line
    }
  }
  const bw = Math.min(cols, Math.round(w * sx))
  const bh = Math.min(rows, Math.round(h * sy))
  const step = Math.max(2, Math.round(Math.min(bw, bh) / 6))
  const nx = (nearX - view.x) * sx - left
  const ny = (nearY - view.y) * sy - top
  let best: { cost: number; col: number; row: number } | undefined
  for (let row = 0; row + bh <= rows; row += step) {
    for (let col = 0; col + bw <= cols; col += step) {
      const a = row * (cols + 1) + col
      const b = row * (cols + 1) + col + bw
      const c = (row + bh) * (cols + 1) + col
      const e = (row + bh) * (cols + 1) + col + bw
      const cost = (sum[e] ?? 0) - (sum[b] ?? 0) - (sum[c] ?? 0) + (sum[a] ?? 0) + NEAR * Math.hypot(col + bw / 2 - nx, row + bh / 2 - ny)
      if (!best || cost < best.cost) best = { cost, col, row }
    }
  }
  if (!best) return undefined
  const at = (r: number, c: number) => out[r * (cols + 1) + c] ?? 0
  const past = at(best.row + bh, best.col + bw) - at(best.row, best.col + bw) - at(best.row + bh, best.col) + at(best.row, best.col)
  // A box wider or taller than the flat's own box never lies inside it.
  const fits = Math.round(w * sx) <= cols && Math.round(h * sy) <= rows
  return { x: (left + best.col + bw / 2) / sx + view.x, y: (top + best.row + bh / 2) / sy + view.y, inside: fits && past <= SLIVER * bw * bh }
}

/** A label's change: its crowded mark, its shift. Read for every label first, then all made. */
type Change = { label: HTMLElement; crowded?: boolean; shift?: { x: number; y: number } }

function place() {
  const changes: Change[] = []
  for (const plans of document.querySelectorAll<HTMLElement>(PLANS)) {
    const stage = plans.querySelector('.scene-floor-plan__stage')?.getBoundingClientRect()
    const labels = [...plans.querySelectorAll<HTMLElement>(LABEL)]
    const boxes = new Map(labels.map((one) => [one, one.getBoundingClientRect()]))
    /*
     * Where each label will stand once this pass is made, for the labels after it to keep
     * clear of: decided one after another, as if each change were made before the next is
     * read. Decided all at once, two names over each other each saw the other small, both
     * showed, then both saw the other big and both hid, over and over (the user,
     * 2026-12-02: "kol el asamy 3ayza tezhar fa wa2t wa7ed").
     */
    const decided = new Map<HTMLElement, { left: number; right: number; top: number; bottom: number }>()
    const dotOf = (one: HTMLElement) => one.querySelector('.scene-floor-plan__dot')?.getBoundingClientRect()
    const svg = plans.querySelector<SVGSVGElement>(OUTLINES)
    const picture = plans.querySelector<HTMLImageElement>(PICTURE)
    const matrix = svg?.getScreenCTM()
    if (!svg || !picture || !matrix || !picture.currentSrc) continue
    const ink = inkOf(picture.currentSrc)
    if (!ink) continue
    const view = svg.viewBox.baseVal as unknown as DOMRect
    const scale = Math.hypot(matrix.a, matrix.b)
    if (!(scale > 0)) continue
    for (const label of labels) {
      const flat = svg.querySelector(`.scene-floor-plan__flat[data-flat="${label.dataset['flat']}"]`)
      const d = flat?.getAttribute('d')
      if (!d) continue
      const box = boxes.get(label)!
      if (box.width === 0) continue
      const was = moved.get(label) ?? { x: 0, y: 0 }
      // Where the engine put it: its centre, less what was added here.
      const cx = box.left + box.width / 2 - was.x
      const cy = box.top + box.height / 2 - was.y
      const inverse = matrix.inverse()
      const engine = new DOMPoint(cx, cy).matrixTransform(inverse)
      // The status shown under the pointer (plan-status-word.ts) stands apart from the name and adds nothing.
      const extra = 0
      const find = (width: number, height: number) => {
        const w = (width + 2 * ROOM) / scale
        const h = (height + 2 * ROOM) / scale
        /*
         * The best spot is costly to find: found again only when the label's size against
         * the plan has changed by a fifth, so a zoom does not search afresh every frame (the
         * user, 2026-12-02: the plan's zoom "bate2 wa bythaz").
         */
        const step = (v: number) => Math.round(Math.log(v) / Math.log(1.2))
        const key = `${picture.currentSrc}|${label.dataset['flat']}|${step(w)}|${step(h)}`
        const flatKey = `${picture.currentSrc}|${label.dataset['flat']}`
        let found = spots.get(key)
        // Mid-zoom, the spot it had: the new one is found once the zoom has stopped.
        if (!found && performance.now() - movedAt < QUIET_MS && lastSpot.has(flatKey)) return lastSpot.get(flatKey)
        if (!found) {
          found = bestSpot(ink, view, d, w, h, engine.x, engine.y)
          if (found) spots.set(key, found)
        }
        if (found) lastSpot.set(flatKey, found)
        return found
      }
      /*
       * A label given its name by the project shows it only where the name runs over no
       * other flat's label; elsewhere it keeps its number alone (data-rh-crowded), as the
       * engine drew it, so names never run over each other on a small plan.
       */
      let spot: Spot | undefined
      if (label.hasAttribute('data-rh-whole')) {
        const crowded = label.hasAttribute('data-rh-crowded')
        if (!crowded) named.set(label, { width: box.width - extra, height: box.height })
        const size = named.get(label)
        const withName = size ? find(size.width, size.height) : undefined
        // It fits where its named box, at its spot, runs over no other flat's label.
        let fits = withName !== undefined
        if (withName && size) {
          const at = new DOMPoint(withName.x, withName.y).matrixTransform(matrix)
          const mine = { left: at.x - size.width / 2, right: at.x + size.width / 2, top: at.y - size.height / 2, bottom: at.y + size.height / 2 }
          // Nor past the plan's own box, where the screen's edge would cut it.
          if (stage && (mine.left < stage.left || mine.right > stage.right || mine.top < stage.top || mine.bottom > stage.bottom)) fits = false
          for (const other of labels) {
            if (!fits) break
            if (other === label) continue
            const them = decided.get(other) ?? boxes.get(other)!
            if (them.right - them.left === 0) continue
            if (mine.left < them.right + GAP && mine.right > them.left - GAP && mine.top < them.bottom + GAP && mine.bottom > them.top - GAP) {
              fits = false
              break
            }
          }
        }
        if (fits && withName && size) {
          const at = new DOMPoint(withName.x, withName.y).matrixTransform(matrix)
          decided.set(label, { left: at.x - size.width / 2, right: at.x + size.width / 2, top: at.y - size.height / 2, bottom: at.y + size.height / 2 })
        } else {
          const dot = dotOf(label)
          if (dot) decided.set(label, dot)
        }
        if (fits === crowded) {
          changes.push({ label, crowded: !fits })
          continue
        }
        spot = fits ? withName : find(box.width - extra, box.height)
      } else {
        if (label.hasAttribute('data-rh-crowded')) changes.push({ label, crowded: false })
        spot = find(box.width - extra, box.height)
      }
      if (!spot) continue
      const there = new DOMPoint(spot.x, spot.y).matrixTransform(matrix)
      const shift = { x: there.x - cx, y: there.y - cy }
      if (Math.abs(shift.x - was.x) < 0.25 && Math.abs(shift.y - was.y) < 0.25) continue
      changes.push({ label, shift })
    }
  }
  if (changes.length === 0) return
  return () => {
    for (const change of changes) {
      if (change.crowded !== undefined) change.label.toggleAttribute('data-rh-crowded', change.crowded)
      if (change.shift) {
        moved.set(change.label, change.shift)
        change.label.style.translate = `${change.shift.x.toFixed(1)}px ${change.shift.y.toFixed(1)}px`
      }
    }
    // A label made whole or crowded changes size: read once more on the next frame.
    if (changes.some((change) => change.crowded !== undefined)) again()
  }
}

let again: () => void = () => {}

/*
 * When the plans or their labels change, and every frame only for a moment while the
 * visitor zooms, drags or slides on the page; not every frame the plans are open.
 */
export function startPlanLabelSpot() {
  again = onPage(PLANS, place, ['data-fit', 'data-rh-whole'])
  // A zoom or a drag on the plan: the spots wait, and are found again once it stops.
  let settle = 0
  const moving = (event: Event) => {
    if (!(event.target as Element | null)?.closest?.(PLANS)) return
    if (event.type === 'pointermove' && (event as PointerEvent).buttons === 0) return
    movedAt = performance.now()
    window.clearTimeout(settle)
    settle = window.setTimeout(() => again(), QUIET_MS + 20)
  }
  for (const type of ['wheel', 'pointermove'] as const) window.addEventListener(type, moving, { capture: true, passive: true })
  busyFor(() => (document.querySelector(PLANS) ? place() : undefined), 500)
}
