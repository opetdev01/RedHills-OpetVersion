import spot from './beach-name.json'
import './beach-name.css'
import { onLabel, currentLabel } from './words.ts'
import { onMap, onPage, busyFor } from './page-watch.ts'
import { shown } from './site-art.ts'
import { pastOpening } from './zoom-steps.ts'

/**
 * The beach's name written along the shore on Location (Nour, 2026-12-20, "Sand Beach 1").
 *
 * Read from her drawing (src/ui/beach-name.json, by scripts/take-beach-name.mjs): in
 * English her own letters, as drawn; in the other languages the catalogue's words, in the
 * site's type, on the arc she set her letters on. It is a name on the
 * ground, so it grows and shrinks with the map, and nothing on it can be pressed. It
 * stands in a layer of its own over the map, drawn again at every zoom, so it stays sharp.
 *
 * It shows only once the map is zoomed in from where Location opens (Nour, the same day):
 * the brush stroke behind it is laid along the shore, its letters come in one after
 * another from the sea, then ride a small wave (src/ui/beach-name.css).
 */
const KEY = 'analysis.part.sand-beach'
const REGION = 'img.layerstack__layer[src*="L1.1-site-outline"]'
const SITE = ".layer-way[data-layer='L1.1-site-outline']"
const NS = 'http://www.w3.org/2000/svg'
const { arc, middle, length, canvas, color, edge, letters, brush } = spot
/** The brush's glow, when her drawing has one. */
const glow = spot.glow as { x: number; y: number; blur: number; tint: string } | null

/** Her words set in the site's type (Poppins 600), in parts of its type size: so ours are sized to run as long as hers. */
const RUN = 6.07
const SIZE = length / RUN
/** How far past the middle of the words the brush is laid, each way: past both its ends. */
const REACH = 1.3
/** Room round the arc's circle for the letters. */
const half = arc.r + 2 * SIZE
const at = (turn: number) => ({ x: arc.x + arc.r * Math.cos(turn), y: arc.y + arc.r * Math.sin(turn) })

const make = (tag: string, attributes: Record<string, string | number>) => {
  const element = document.createElementNS(NS, tag)
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value))
  return element
}

let node: SVGSVGElement | undefined
let written = ''

/**
 * One letter (or one Arabic word) in the two groups that move it (beach-name.css): the
 * outer comes in from the sea, the inner rides the wave. Each is told its turn and which
 * way is inland from where it stands.
 */
function piece(svg: SVGSVGElement, drawn: SVGElement, order: number, turn: number) {
  const outer = make('g', { class: 'rh-beach-name__letter' })
  const inner = make('g', { class: 'rh-beach-name__wave' })
  outer.style.setProperty('--i', String(order))
  outer.style.setProperty('--x', Math.cos(turn).toFixed(4))
  outer.style.setProperty('--y', Math.sin(turn).toFixed(4))
  inner.append(drawn)
  outer.append(inner)
  svg.append(outer)
}

/**
 * The brush stroke behind the letters, as she drew it, its glow under it if it has one. A mask drawn
 * along the letters' arc lays it down from where the words begin (beach-name.css).
 */
function stroke(words: string): SVGElement[] {
  const ends = [at(middle - REACH), at(middle + REACH)]
  const arabic = /\p{Script=Arabic}/u.test(words)
  if (arabic) ends.reverse()
  const [from, to] = ends as [{ x: number; y: number }, { x: number; y: number }]
  const mask = make('mask', { id: 'rh-beach-brush', maskUnits: 'userSpaceOnUse', x: arc.x - 2 * half, y: arc.y - 2 * half, width: 4 * half, height: 4 * half })
  mask.append(make('path', { class: 'rh-beach-name__sweep', d: `M${from.x} ${from.y}A${arc.r} ${arc.r} 0 0 ${arabic ? 0 : 1} ${to.x} ${to.y}`, pathLength: 1, fill: 'none', stroke: '#fff', 'stroke-width': 4 * SIZE }))
  const laid = make('g', { mask: 'url(#rh-beach-brush)' })
  laid.append(make('path', { d: brush.shape, fill: brush.color, 'fill-opacity': brush.opacity }))
  if (!glow) return [mask, laid]
  const soft = make('filter', { id: 'rh-beach-glow', 'color-interpolation-filters': 'sRGB' })
  soft.append(
    make('feColorMatrix', { in: 'SourceAlpha', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0', result: 'solid' }),
    make('feOffset', { dx: glow.x, dy: glow.y }),
    make('feGaussianBlur', { stdDeviation: glow.blur }),
    make('feComposite', { in2: 'solid', operator: 'out' }),
    make('feColorMatrix', { values: glow.tint }),
  )
  laid.prepend(make('path', { d: brush.shape, filter: 'url(#rh-beach-glow)' }))
  return [mask, soft, laid]
}

function write(svg: SVGSVGElement, words: string) {
  svg.replaceChildren()
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', words)
  if (document.documentElement.lang.startsWith('en')) {
    letters.forEach((d, i) => {
      const shape = make('path', { d, stroke: color, 'stroke-width': edge, 'stroke-linejoin': 'round' }) as SVGPathElement
      svg.append(shape)
      const box = shape.getBBox()
      piece(svg, shape, i, Math.atan2(box.y + box.height / 2 - arc.y, box.x + box.width / 2 - arc.x))
    })
    return
  }
  /*
   * Set straight first, to be measured. Then each letter is turned to the arc where it
   * stands; Arabic letters join, so there each whole word is, the first at the right.
   */
  const arabic = /\p{Script=Arabic}/u.test(words)
  const ruler = make('text', {}) as SVGTextElement
  svg.append(ruler)
  const run = (text: string) => {
    ruler.textContent = text
    return ruler.getComputedTextLength()
  }
  const parts = arabic ? words.split(/\s+/) : [...words]
  const gap = arabic ? SIZE / 4 : 0
  const widths = parts.map(run)
  // A letter starts where the ones before it end, as the type spaces them.
  const starts = parts.map((_, i) => (arabic ? widths.slice(0, i).reduce((sum, w) => sum + w + gap, 0) : run(parts.slice(0, i + 1).join('')) - widths[i]!))
  const whole = starts[starts.length - 1]! + widths[widths.length - 1]!
  ruler.remove()
  parts.forEach((part, i) => {
    if (!part.trim()) return
    const along = starts[i]! + widths[i]! / 2 - whole / 2
    const turn = middle + (arabic ? -along : along) / arc.r
    const { x, y } = at(turn)
    const text = make('text', { 'text-anchor': 'middle', transform: `translate(${x} ${y}) rotate(${(turn * 180) / Math.PI + 90})`, ...(arabic ? { direction: 'rtl' } : {}) })
    text.textContent = part
    piece(svg, text, i, turn)
  })
}

function follow() {
  const region = document.querySelector<HTMLElement>(REGION)
  const site = document.querySelector<HTMLElement>(SITE)
  const host = region?.closest<HTMLElement>('.leaflet-container')
  const words = currentLabel()?.(KEY)
  if (!region || !site || !host || !words) {
    if (node?.isConnected && node.style.display !== 'none') return () => (node!.style.display = 'none')
    return
  }
  const box = region.getBoundingClientRect()
  const room = host.getBoundingClientRect()
  const opacity = shown(site)
  const near = pastOpening()
  // A view fading in or out moves no map: look again shortly, until it is fully shown.
  if (opacity < 1) setTimeout(() => again?.(), 150)
  return () => {
    if (!node) {
      node = make('svg', { class: 'rh-beach-name', 'data-rh-own': '', viewBox: `${arc.x - half} ${arc.y - half} ${2 * half} ${2 * half}`, 'font-size': SIZE, fill: color }) as SVGSVGElement
    }
    // After the map's own layers, which come again with each visit to Location (as src/ui/site-art.ts).
    const map = host.querySelector(':scope > .leaflet-map-pane')
    if (node.parentElement !== host || (map && node.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING)) host.append(node)
    node.style.display = box.width > 0 && opacity > 0 ? '' : 'none'
    if (written !== words && node.style.display === '') {
      write(node, words)
      node.prepend(...stroke(words))
      written = words
    }
    const scale = box.width / canvas
    node.style.left = `${box.left - room.left + (arc.x - half) * scale}px`
    node.style.top = `${box.top - room.top + (arc.y - half) * scale}px`
    node.style.width = `${2 * half * scale}px`
    node.style.height = `${2 * half * scale}px`
    node.style.opacity = String(opacity)
    node.toggleAttribute('data-near', near)
  }
}

let again: (() => void) | undefined
export function startBeachName() {
  again = onPage(REGION, follow, ['style', 'class', 'src'])
  onMap(follow)
  busyFor(follow, 900)
  onLabel(again)
  // The type may arrive after the words: the Arabic words are placed by their widths.
  document.fonts?.addEventListener('loadingdone', () => {
    written = ''
    again?.()
  })
}
