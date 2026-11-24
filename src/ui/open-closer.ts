import { watchAltitude } from './zoom-steps.ts'
import { zoomNow } from './zoom-on-choose.ts'

/**
 * The Location page opens one step closer, on the site (Nour, 2026-11-24:
 * "make this zoom the default when I come to the Location page").
 *
 * The engine always opens a page on its whole picture (its `homeView`; no
 * setting chooses another), so on every arrival at the Region — after the
 * intro's film, or back from the masterplan — the map takes one of its own
 * zoom steps (src/ui/zoom-steps.ts) towards the middle of the site, read from
 * the site's own button on the map. Nothing here is a coordinate. A visitor
 * who has already zoomed is left where they are.
 */

const REGION = 'region'
const SITE = ".layer-way[data-layer='L1.1-site-outline']"
/** How long the map is given to settle on arriving (its flight, or the film giving way) before it steps in. */
const SETTLE_MS = 900

let pending: number | undefined

function stepIn() {
  pending = undefined
  const site = document.querySelector<HTMLElement>(SITE)?.getBoundingClientRect()
  const map = document.querySelector<HTMLElement>('.leaflet-container')
  const zoom = zoomNow()
  if (!site || !(site.width > 0) || !map || zoom === undefined || zoom > 1.05) return
  map.dispatchEvent(
    new WheelEvent('wheel', {
      deltaY: -100,
      clientX: site.x + site.width / 2,
      clientY: site.y + site.height / 2,
      bubbles: true,
      cancelable: true,
    }),
  )
}

/** Wait until the Region is in view: no intro over it, and the film after Start gone. */
function whenShown() {
  const covered = document.querySelector('[data-intro]') || !document.documentElement.classList.contains('rh-chrome-in')
  if (covered) {
    pending = window.setTimeout(whenShown, 250)
    return
  }
  pending = window.setTimeout(stepIn, SETTLE_MS)
}

export function startOpenCloser() {
  watchAltitude((id) => {
    if (pending !== undefined) window.clearTimeout(pending)
    pending = undefined
    if (id === REGION) whenShown()
  })
}
