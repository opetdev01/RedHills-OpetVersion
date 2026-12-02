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
  if (matrix && trace && onScreen > 0) {
    const scale = Math.hypot(matrix.a, matrix.b)
    trace.dataset['rhPen'] ??= trace.getAttribute('stroke-width') ?? ''
    const own = Number.parseFloat(trace.dataset['rhPen'] ?? '')
    const pen = Math.max(own || 0, (onScreen / scale) * PEN_ROOM)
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
