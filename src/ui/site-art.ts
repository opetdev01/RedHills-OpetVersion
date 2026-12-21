import wordArt from './site-logo-word.svg?raw'
import baseArt from './site-logo-base.svg?raw'
import { steadyScale } from './mark-scale.ts'
import { busyFor, onMap, onPage } from './page-watch.ts'

/**
 * The Red Hills wordmark and the site's shape on Location, drawn sharp (Nour,
 * 2026-12-06: "the logo on Location is very pixelated, it and the site's shape, on the
 * web and the phone"; then "still pixelated on the web").
 *
 * They were pictures inside the map's picture of the Region: the wordmark a background
 * picture on the site's button, the shape the engine's picture of the whole Region,
 * exported with its smoothing off (crispEdges). A browser draws that whole layer once
 * and stretches it as the map zooms, so its edges came out blocky; drawn as drawings
 * inside the same layer they were still stretched with it on a computer.
 *
 * So the same drawings (her "Red Hills Site location" file, src/ui/site-logo-*.svg)
 * stand in a layer of their own over the map, as the places' pins do, never stretched:
 * each frame the map moves they take the site's button's place and size on the screen
 * and are drawn again at that size. Their boxes against the button are the ones the
 * pictures had (--logo-* and --base-*, site-logo.css and site-logo-base.css): nothing
 * is measured here but where the button is. The button stays, unseen, for the pointer
 * (site-hit.ts) and for what reads its place (mark-scale.ts, open-closer.ts).
 * Drawn by src/ui/SiteLogo.css.
 *
 * The wordmark and its line keep one size on the screen at every zoom, as the
 * places' circles do (Nour, 2026-12-20); the site's shape is land, and zooms with the map.
 * Both are resized about the line's foot, on the site, so they stay tied to it.
 */
const SITE = ".layer-way[data-layer='L1.1-site-outline']"
const ART = 'rh-site-art'
const BOXES = ['--logo-left', '--logo-top', '--logo-width', '--logo-height', '--base-left', '--base-top', '--base-width', '--base-height']

/** A drawing as inline SVG filling its box, its edges smoothed, its ids its own. */
function inline(art: string, tag: string): string {
  const doc = new DOMParser().parseFromString(art, 'image/svg+xml')
  const svg = doc.documentElement
  svg.removeAttribute('width')
  svg.removeAttribute('height')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  for (const part of svg.querySelectorAll('[shape-rendering]')) part.removeAttribute('shape-rendering')
  let text = new XMLSerializer().serializeToString(svg)
  for (const element of svg.querySelectorAll('[id]')) {
    const id = element.id
    text = text.replaceAll(`"${id}"`, `"${tag}-${id}"`).replaceAll(`#${id})`, `#${tag}-${id})`).replaceAll(`"#${id}"`, `"#${tag}-${id}"`)
  }
  return text
}

/** The line to the wordmark, in the site's drawing: the path that only has a stroke. */
const lineOf = (root: ParentNode) => root.querySelector<SVGPathElement>('svg > path[stroke]:not([fill]), svg > path[stroke][fill="none"]')

/** The line's foot (its lowest point), in the picture's own units, and in parts of the wordmark's box. */
function footOf(line: SVGPathElement) {
  const n = (line.getAttribute('d')?.match(/-?\d*\.?\d+/g) ?? []).map(Number)
  let foot = { x: n[0] ?? 0, y: n[1] ?? 0 }
  for (let i = 2; i + 1 < n.length; i += 2) if (n[i + 1]! > foot.y) foot = { x: n[i]!, y: n[i + 1]! }
  const [left = 0, top = 0, width = 1, height = 1] = (wordArt.match(/viewBox="([^"]*)"/)?.[1] ?? '').split(/\s+/).map(Number)
  return { ...foot, across: (foot.x - left) / width, down: (foot.y - top) / height }
}

/** Her line drawn unbroken (Nour, 2026-12-20): one stroke from the first of its dashes to the last, at her weight. */
function unbroken(line: SVGPathElement) {
  const n = (line.getAttribute('d')?.match(/-?\d*\.?\d+/g) ?? []).map(Number)
  const points: [number, number][] = []
  for (let i = 0; i + 1 < n.length; i += 2) points.push([n[i]!, n[i + 1]!])
  if (points.length < 2) return
  points.sort((a, b) => a[1] - b[1])
  line.setAttribute('d', `M${points[0]!.join(' ')}L${points[points.length - 1]!.join(' ')}`)
}

let keep = 1
let art: HTMLElement | undefined
function artFor(host: HTMLElement): HTMLElement {
  if (art && art.parentElement === host) {
    /*
     * Coming back to Location, the engine draws a new map in the same host, after this
     * layer. The two stand at the same height (z-index 400), where the later one covers
     * the other, so the drawings went missing under the map (the user, 2026-12-14): they
     * step over the new map again.
     */
    const map = host.querySelector(':scope > .leaflet-map-pane')
    if (map && art.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING) host.append(art)
    return art
  }
  art?.remove()
  art = document.createElement('div')
  art.className = ART
  art.setAttribute('aria-hidden', 'true')
  art.setAttribute('data-rh-own', '')
  art.innerHTML =
    `<span class="${ART}__site">${inline(baseArt, `${ART}-site`)}</span>` +
    `<span class="${ART}__word">${inline(wordArt, `${ART}-word`)}</span>`
  const line = lineOf(art)
  if (line) unbroken(line)
  host.append(art)
  return art
}

/** How much of the button shows: its own fade and its layer's (a view coming or going). */
export function shown(site: HTMLElement): number {
  let opacity = 1
  for (let at: HTMLElement | null = site; at && !at.classList.contains('leaflet-container'); at = at.parentElement) {
    const look = getComputedStyle(at)
    if (look.display === 'none' || look.visibility === 'hidden') return 0
    opacity *= Number(look.opacity)
  }
  return opacity
}

let hooked: HTMLElement | undefined
function follow() {
  const site = document.querySelector<HTMLElement>(SITE)
  const host = site?.closest<HTMLElement>('.leaflet-container')
  if (!site || !host) {
    if (art?.isConnected && art.style.display !== 'none') return () => (art!.style.display = 'none')
    return
  }
  const box = site.getBoundingClientRect()
  const room = host.getBoundingClientRect()
  const opacity = shown(site)
  /*
   * A view fading in or out (the intro's way to Location among them) moves no map:
   * while the button is not fully shown, look again shortly, until it is.
   */
  if (opacity < 1) setTimeout(() => again?.(), 150)
  const hovered = site.matches(':hover')
  const look = getComputedStyle(site)
  keep = steadyScale() ?? keep
  const boxes = BOXES.map((name) => [name, look.getPropertyValue(name).trim()] as const)
  return () => {
    const node = artFor(host)
    if (hooked !== site) {
      hooked = site
      // The wordmark rises on hover, as it did on the button.
      site.addEventListener('pointerover', () => art?.setAttribute('data-hover', ''))
      site.addEventListener('pointerout', () => art?.removeAttribute('data-hover'))
    }
    for (const [name, value] of boxes) if (value && node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value)
    const line = lineOf(node)
    if (line) {
      const foot = footOf(line)
      line.setAttribute('transform', `translate(${foot.x} ${foot.y}) scale(${keep.toFixed(4)}) translate(${-foot.x} ${-foot.y})`)
      // On the document, as the unseen shape the pointer meets takes the same size (site-hit.ts).
      const root = document.documentElement.style
      root.setProperty('--logo-foot-x', foot.across.toFixed(5))
      root.setProperty('--logo-foot-y', foot.down.toFixed(5))
      root.setProperty('--logo-keep', keep.toFixed(4))
    }
    node.style.display = box.width > 0 && opacity > 0 ? '' : 'none'
    node.style.left = `${box.left - room.left}px`
    node.style.top = `${box.top - room.top}px`
    node.style.width = `${box.width}px`
    node.style.height = `${box.height}px`
    node.style.opacity = String(opacity)
    node.toggleAttribute('data-hover', hovered)
  }
}

/** While the site's button is on the page, as the map moves, and a moment after any move (a zoom glides). */
let again: (() => void) | undefined
export function startSiteArt() {
  again = onPage(SITE, follow, ['style', 'class'])
  onMap(follow)
  busyFor(follow, 900)
}
