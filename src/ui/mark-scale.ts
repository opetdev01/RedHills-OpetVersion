import { redHillsMap } from '@project/index.ts'
import { onMap, onPage } from './page-watch.ts'

const { layerAssets } = redHillsMap

/**
 * Place marks that grow and shrink with the map (Nour, 2026-11-18).
 *
 * The engine draws each place mark at one fixed size on a zoomable view, while
 * the roads grow and shrink with the map. This tells the stylesheet how far the
 * Region is zoomed, so a mark keeps step with its road: `--mark-scale` on the
 * document is how much to enlarge the engine's mark so its name capsule is
 * `--mark-base` tall at the opening view, growing and shrinking with the map
 * between `--mark-min` and `--mark-max`. The three sizes are the stylesheet's
 * (src/ui/PlaceMarks.css), per screen width; nothing here is a size.
 *
 * The zoom is read from the Region picture itself: the site outline's drawn
 * width against the picture's own, beside the scale at which the opening view
 * (the whole picture, filling the map) draws it.
 */

const SITE = 'img.layerstack__layer[src*="L1.1-site-outline"]'
/** Each place mark's measured artwork, by member: its dot's radius on the picture. */
const MARKS = 'L1.2-destinations-'
type Assets = Record<string, { mark?: { dot: { r: number } } } | undefined>

const px = (style: CSSStyleDeclaration, name: string) => Number.parseFloat(style.getPropertyValue(name))

/** Everything read first; then every property is set (src/ui/page-watch.ts). */
function measure() {
  const root = document.documentElement
  const site = document.querySelector<HTMLImageElement>(SITE)
  const pill = document.querySelector<HTMLElement>('.place-mark__pill')
  const map = site?.closest<HTMLElement>('.leaflet-container')
  if (!site?.naturalWidth || !pill || !map) return

  const drawn = site.getBoundingClientRect().width / site.naturalWidth
  const opening = Math.max(map.clientWidth / site.naturalWidth, map.clientHeight / site.naturalHeight)
  const zoom = drawn / opening

  const look = getComputedStyle(root)
  const base = px(look, '--mark-base')
  const min = px(look, '--mark-min')
  const max = px(look, '--mark-max')
  const engine = Number.parseFloat(pill.style.getPropertyValue('--place-mark-pill-height'))
  if (!(base > 0 && min > 0 && max > 0 && engine > 0)) return

  const wanted = Math.min(max, Math.max(min, base * zoom))
  const sets: [HTMLElement, string, string][] = [
    [root, '--mark-scale', (wanted / engine).toFixed(3)],
    // The engine's capsule height, for parts sized from the names (the site logo, src/ui/SiteLogo.css).
    [root, '--mark-engine-height', `${engine.toFixed(2)}px`],
  ]
  const apply = () => {
    for (const [el, name, value] of sets) if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value)
  }
  /*
   * Location's circles, cards, lines and dots keep one size on the screen at every zoom
   * (Nour, 2026-12-20): --mark-fit enlarges the engine's mark, itself drawn at one fixed
   * size, until a card is --mark-card-h tall (PlaceMarks.css). --mark-grow is that height
   * against --place-card-h, for parts sized beside the card (place-lines.css). --mark-dot,
   * on each mark, is where its dot is, to scale from, so it stays on its place. --pin-fit
   * turns a length on the picture into one on the engine's dot: as drawn, a dot of radius
   * r is 2r long.
   */
  const steady = px(look, '--mark-card-h')
  const card = px(look, '--place-card-h')
  if (!(steady > 0 && card > 0)) return apply
  for (const mark of document.querySelectorAll<HTMLElement>('.place-mark')) {
    const dot = mark.querySelector<HTMLElement>('.place-mark__dot')
    const r = (layerAssets as Assets)[`${MARKS}${mark.dataset['member']}`]?.mark?.dot.r
    const dotPx = Number.parseFloat(dot?.style.width ?? '')
    if (!dot || !r || !(dotPx > 0)) continue
    const x = Number.parseFloat(dot.style.left) + dotPx / 2
    const y = Number.parseFloat(dot.style.top) + Number.parseFloat(dot.style.height) / 2
    sets.push([mark, '--mark-dot', `${x.toFixed(2)}px ${y.toFixed(2)}px`])
    // The engine's dot as drawn, so a phone can draw the pin at its full size rather than enlarge a small one (PlaceMarks.css).
    sets.push([mark, '--rh-dot-w', `${dotPx.toFixed(3)}px`])
    sets.push([root, '--pin-fit', (1 / (2 * r)).toFixed(5)])
  }
  sets.push([root, '--mark-fit', (steady / engine).toFixed(4)], [root, '--mark-grow', (steady / card).toFixed(4)])
  return apply
}

/**
 * How much to resize what she drew on the picture so it stands beside the marks at their
 * one size: 1 at the zoom where the picture itself draws them that size, less when zoomed
 * in, more when zoomed out. For the Red Hills wordmark (src/ui/site-art.ts), which keeps
 * one size too. Undefined while the marks are not on the page.
 */
export function steadyScale(): number | undefined {
  const site = document.querySelector<HTMLImageElement>(SITE)
  const steady = px(getComputedStyle(document.documentElement), '--mark-card-h')
  for (const mark of document.querySelectorAll<HTMLElement>('.place-mark')) {
    const r = (layerAssets as Assets)[`${MARKS}${mark.dataset['member']}`]?.mark?.dot.r
    const dotPx = Number.parseFloat(mark.querySelector<HTMLElement>('.place-mark__dot')?.style.width ?? '')
    const engine = Number.parseFloat(mark.querySelector<HTMLElement>('.place-mark__pill')?.style.getPropertyValue('--place-mark-pill-height') ?? '')
    if (!site?.naturalWidth || !r || !(dotPx > 0 && engine > 0 && steady > 0)) continue
    const drawn = site.getBoundingClientRect().width / site.naturalWidth
    if (!(drawn > 0)) return
    return ((steady / engine) * (dotPx / (2 * r))) / drawn
  }
  return
}

/** Keep `--mark-scale` current: when the Region's marks come, and while its map moves or zooms. */
export function startMarkScale() {
  onPage('.place-mark', measure, ['src'])
  onMap(() => (document.querySelector(SITE) ? measure() : undefined))
}
