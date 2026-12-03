import { onMap, onPage } from './page-watch.ts'

/**
 * A place's road keeps one width on the screen at every zoom (Nour, 2026-12-02: "grow
 * with every step of the zoom out, so its size stays the same"; then "still not right,
 * make the size one").
 *
 * The engine draws each road (the L1.3-connections layers) as one picture on the map,
 * which scales with it, revealed by a moving pen (its mask). A picture's line cannot keep
 * a width on the screen (a filter that thickens it works in whole pixels, so it came out
 * a little different at each zoom). So the road's own drawing is read from its file and
 * drawn again, as a drawing, beside the engine's picture, in the same place, under the
 * same pen: its line keeps --rh-road-width on the screen whatever the zoom (SVG's
 * non-scaling stroke; the width is a look, in red-hills.css), everything else in it (the
 * dot at the site) scales with the map as drawn. The engine's picture stays, unseen, and
 * its fading in and out is copied onto the drawing. Nothing here is a measurement.
 */
const ROAD = 'image[href*="L1.3-connections"]'
const DRAWN = 'rh-road'
const SVG_NS = 'http://www.w3.org/2000/svg'
/** The revealing pen's room round the line, as a share of the line. */
const PEN_ROOM = 1.3

/**
 * A drawing's path of straight lines as its closed shapes, each a list of points in the
 * drawing's own units (M, L, H, V and Z, upper and lower case: what the road files hold).
 */
function polygons(d: string): [number, number][][] {
  const out: [number, number][][] = []
  let shape: [number, number][] = []
  let x = 0
  let y = 0
  let startX = 0
  let startY = 0
  const tokens = d.match(/[MmLlHhVvZz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? []
  let command = ''
  for (let at = 0; at < tokens.length; ) {
    const token = tokens[at]!
    if (/[A-Za-z]/.test(token)) {
      command = token
      at++
      if (command === 'Z' || command === 'z') {
        if (shape.length > 0) out.push(shape)
        shape = []
        x = startX
        y = startY
      }
      continue
    }
    const n = (k: number) => Number(tokens[at + k])
    switch (command) {
      case 'M':
      case 'm':
        if (shape.length > 0) out.push(shape)
        x = command === 'M' ? n(0) : x + n(0)
        y = command === 'M' ? n(1) : y + n(1)
        startX = x
        startY = y
        shape = [[x, y]]
        at += 2
        // Further pairs after a move are lines.
        command = command === 'M' ? 'L' : 'l'
        break
      case 'L':
      case 'l':
        x = command === 'L' ? n(0) : x + n(0)
        y = command === 'L' ? n(1) : y + n(1)
        shape.push([x, y])
        at += 2
        break
      case 'H':
      case 'h':
        x = command === 'H' ? n(0) : x + n(0)
        shape.push([x, y])
        at += 1
        break
      case 'V':
      case 'v':
        y = command === 'V' ? n(0) : y + n(0)
        shape.push([x, y])
        at += 1
        break
      default:
        at++
    }
  }
  if (shape.length > 0) out.push(shape)
  return out.filter((points) => points.length >= 3)
}

/** Each road's drawing, parsed from its file, once. */
const drawings = new Map<string, SVGSVGElement | 'loading'>()

function drawingOf(href: string): SVGSVGElement | undefined {
  const known = drawings.get(href)
  if (known === 'loading') return undefined
  if (known) return known
  drawings.set(href, 'loading')
  void fetch(href)
    .then((response) => response.text())
    .then((text) => {
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
      const svg = doc.documentElement as unknown as SVGSVGElement
      if (svg.nodeName !== 'svg') throw new Error('not a drawing')
      // The road's line: its orange stroke keeps its width on the screen.
      for (const line of svg.querySelectorAll('[stroke="#e96100" i], [stroke="#E96100"]')) {
        if (line.getAttribute('fill') && line.getAttribute('fill') !== 'none') continue
        line.setAttribute('vector-effect', 'non-scaling-stroke')
        line.setAttribute('class', `${DRAWN}__line`)
      }
      // The arrows along a road (the airport's): each its own shape, to grow about its own middle.
      for (const arrows of svg.querySelectorAll('[fill="#e96100" i], [fill="#E96100"]')) {
        if (arrows.nodeName !== 'path') continue
        const group = doc.createElementNS(SVG_NS, 'g')
        group.setAttribute('class', `${DRAWN}__arrows`)
        for (const points of polygons(arrows.getAttribute('d') ?? '')) {
          const xs = points.map(([x]) => x)
          const ys = points.map(([, y]) => y)
          const arrow = arrows.cloneNode() as Element
          arrow.setAttribute('d', `M${points.map(([x, y]) => `${x},${y}`).join('L')}Z`)
          arrow.setAttribute('class', `${DRAWN}__arrow`)
          arrow.setAttribute('data-cx', String((Math.min(...xs) + Math.max(...xs)) / 2))
          arrow.setAttribute('data-cy', String((Math.min(...ys) + Math.max(...ys)) / 2))
          arrow.setAttribute('data-size', String(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))))
          group.append(arrow)
        }
        arrows.replaceWith(group)
      }
      drawings.set(href, svg)
      wake()
    })
    .catch(() => drawings.delete(href))
  return undefined
}

function place(road: SVGImageElement) {
  const svg = road.ownerSVGElement
  const href = road.getAttribute('href') ?? ''
  const drawing = drawingOf(href)
  if (!svg || !drawing) return
  let copy = road.nextElementSibling instanceof SVGGElement && road.nextElementSibling.classList.contains(DRAWN) ? road.nextElementSibling : undefined
  if (copy && copy.dataset['for'] !== href) {
    copy.remove()
    copy = undefined
  }
  if (!copy) {
    copy = document.createElementNS(SVG_NS, 'g')
    copy.classList.add(DRAWN)
    copy.setAttribute('data-rh-own', '')
    copy.dataset['for'] = href
    const inner = document.importNode(drawing, true) as SVGSVGElement
    // In the picture's own box, as the engine places it.
    for (const name of ['x', 'y', 'width', 'height', 'preserveAspectRatio']) {
      const value = road.getAttribute(name)
      if (value !== null) inner.setAttribute(name, value)
    }
    inner.setAttribute('aria-hidden', 'true')
    copy.append(inner)
    road.after(copy)
  }
  // Under the same pen as the picture, and fading as it does.
  const mask = road.getAttribute('mask')
  if (mask !== null && copy.getAttribute('mask') !== mask) copy.setAttribute('mask', mask)
  const look = getComputedStyle(road)
  if (copy.style.opacity !== look.opacity) copy.style.opacity = look.opacity
  if (road.style.visibility !== 'hidden') road.style.visibility = 'hidden'

  // The pen widens with the line where the map is drawn small, so the line is never cut.
  const matrix = svg.getScreenCTM()
  const onScreen = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rh-road-width'))
  const trace = svg.querySelector<SVGElement>('.layerstack__trace')
  /*
   * A road's arrows (the airport's) at --rh-road-arrow on the screen, where it is set
   * (a phone: Nour, 2026-12-03, they could not be seen), each grown about its own middle
   * and never shrunk below its drawn size; elsewhere as drawn.
   */
  const arrowPx = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rh-road-arrow'))
  if (matrix) {
    const scale = Math.hypot(matrix.a, matrix.b)
    for (const arrow of copy.querySelectorAll<SVGPathElement>(`.${DRAWN}__arrow`)) {
      const size = Number(arrow.dataset['size'])
      const grow = arrowPx > 0 && size > 0 && scale > 0 ? Math.max(1, arrowPx / (size * scale)) : 1
      const cx = arrow.dataset['cx']
      const cy = arrow.dataset['cy']
      const transform = grow === 1 ? '' : `translate(${cx} ${cy}) scale(${grow.toFixed(3)}) translate(${-Number(cx)} ${-Number(cy)})`
      if ((arrow.getAttribute('transform') ?? '') !== transform) {
        if (transform) arrow.setAttribute('transform', transform)
        else arrow.removeAttribute('transform')
      }
    }
  }
  if (matrix && trace && onScreen > 0) {
    const scale = Math.hypot(matrix.a, matrix.b)
    trace.dataset['rhPen'] ??= trace.getAttribute('stroke-width') ?? ''
    const own = Number.parseFloat(trace.dataset['rhPen'] ?? '')
    // As wide as the line, and as the arrows where they are grown, with room round them.
    const widest = Math.max(onScreen, arrowPx > 0 ? arrowPx : 0)
    const pen = Math.max(own || 0, (widest / scale) * PEN_ROOM)
    if (Math.abs(Number.parseFloat(trace.getAttribute('stroke-width') ?? '') - pen) > 0.5) trace.setAttribute('stroke-width', pen.toFixed(1))
  }
}

function update() {
  for (const road of document.querySelectorAll<SVGImageElement>(ROAD)) place(road)
  // A drawing whose picture the engine took away goes with it.
  for (const copy of document.querySelectorAll<SVGGElement>(`g.${DRAWN}`)) {
    const before = copy.previousElementSibling
    if (!(before instanceof SVGImageElement) || before.getAttribute('href') !== copy.dataset['for']) copy.remove()
  }
}

/*
 * Run on the page's one watch (src/ui/page-watch.ts), not on every frame: when a road
 * comes, goes or changes, and while the map moves (the pen follows the zoom). A road just
 * come fades in and is drawn by its pen over a moment, so for a little while after it
 * changes the drawing follows it every frame, then stops.
 */
const FOLLOW_MS = 1600
let followUntil = 0
let following = false
function follow() {
  update()
  if (performance.now() < followUntil) requestAnimationFrame(follow)
  else following = false
}
function wake() {
  followUntil = performance.now() + FOLLOW_MS
  if (following) return
  following = true
  requestAnimationFrame(follow)
}

export function startRoadThicken() {
  onPage(`${ROAD}, g.${DRAWN}`, wake, ['href', 'mask'])
  onMap(() => update)
}
