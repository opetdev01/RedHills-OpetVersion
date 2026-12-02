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
/** How much of its shrink a card is given back as the map zooms out, and the most it grows (a share and a ratio, not sizes). */
const PILL_BOOST_SHARE = 0.6
const PILL_BOOST_MAX = 1.6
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
   * Location pins and cards (Nour, 2026-11-22) are the size she drew them on
   * the map while the map is zoomed out, and stop growing once a card is
   * --place-card-h tall on the screen (PlaceMarks.css), keeping that size as
   * the map zooms in further (2026-11-23: "the same size even with the zoom",
   * then "shrink when zoomed out", so the pins at the map's top edge fit).
   * --mark-fit enlarges the engine's mark (drawn at one fixed size) to that;
   * as drawn, it is the map's own scale, read from a dot's drawn width against
   * its radius on the picture. --mark-dot, on each mark, is where its dot is,
   * to scale from, so the pin stays on its place. --pin-fit turns a length on
   * the picture into one on the engine's dot, so the pin keeps the size she
   * drew it beside its card: as drawn, a dot of radius r is 2r long.
   */
  const card = px(look, '--place-card-h')
  if (!(card > 0)) return apply
  let fit = card / engine
  for (const mark of document.querySelectorAll<HTMLElement>('.place-mark')) {
    const dot = mark.querySelector<HTMLElement>('.place-mark__dot')
    const r = (layerAssets as Assets)[`${MARKS}${mark.dataset['member']}`]?.mark?.dot.r
    const dotPx = Number.parseFloat(dot?.style.width ?? '')
    if (!dot || !r || !(dotPx > 0)) continue
    fit = Math.min(fit, drawn / (dotPx / (2 * r)))
    const x = Number.parseFloat(dot.style.left) + dotPx / 2
    const y = Number.parseFloat(dot.style.top) + Number.parseFloat(dot.style.height) / 2
    sets.push([mark, '--mark-dot', `${x.toFixed(2)}px ${y.toFixed(2)}px`])
    // The engine's dot as drawn, so a phone can draw the pin at its full size rather than enlarge a small one (PlaceMarks.css).
    sets.push([mark, '--rh-dot-w', `${dotPx.toFixed(3)}px`])
    sets.push([root, '--pin-fit', (1 / (2 * r)).toFixed(5)])
  }
  sets.push([root, '--mark-fit', fit.toFixed(4)])
  /*
   * The chosen place's card grows back a little as the map zooms out (Nour, 2026-12-02:
   * "a bit, not much, so it shows"): it shrinks with the map as the pins do, and is
   * given back part of that shrink (--pill-boost, red-hills.css), never past its cap.
   * Each card grows from its end that meets its line, so it stays on it (--pill-origin).
   */
  const shrunk = card / engine / fit
  sets.push([root, '--pill-boost', shrunk > 1 ? Math.min(PILL_BOOST_MAX, shrunk ** PILL_BOOST_SHARE).toFixed(3) : '1'])
  for (const mark of document.querySelectorAll<HTMLElement>('.place-mark')) {
    const dot = mark.querySelector<HTMLElement>('.place-mark__dot')?.getBoundingClientRect()
    const pill = mark.querySelector<HTMLElement>('.place-mark__pill')?.getBoundingClientRect()
    if (!dot || !pill || pill.width === 0) continue
    sets.push([mark, '--pill-origin', pill.left + pill.width / 2 < dot.left + dot.width / 2 ? 'right center' : 'left center'])
  }
  return apply
}

/** Keep `--mark-scale` current: when the Region's marks come, and while its map moves or zooms. */
export function startMarkScale() {
  onPage('.place-mark', measure, ['src'])
  onMap(() => (document.querySelector(SITE) ? measure() : undefined))
}
