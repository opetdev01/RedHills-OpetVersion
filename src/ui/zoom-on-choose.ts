/**
 * Choosing a place zooms in on it (Nour, 2026-11-18).
 *
 * The engine flies to a chosen building (`selection.zoomTo`) but not to a
 * chosen place, so this does it from outside: when a place mark is pressed
 * and becomes chosen, the map is zoomed in one whole step around that place's
 * point, as a mouse wheel over the point would. The Region zooms in Adel's
 * three steps (src/ui/zoom-steps.ts catches every wheel and moves exactly one
 * step, smoothly), so one wheel is one step. A map already at the second step
 * (×2.25) or closer stays as it is; nothing ever zooms out.
 *
 * A stopgap until the engine can fly to a chosen place: it leans on the map
 * zooming round the point under a wheel, and is the first thing to remove then.
 */

/**
 * Only the four places round the site's logo zoom in when chosen (the user,
 * 2026-11-29: "ana 3ayz dol bas el 7awalen el logo homa el ye7sl zoom in"); the
 * places further down the coast are chosen where they are.
 */
const ZOOMS = new Set(['pharaonic-gate', 'old-town', 'arrival-piazza', 'new-marina'])

/** No step in once the Region is this close: the second of the three steps (1.5 × 1.5). */
const CLOSE_ENOUGH = 2.25
const SITE = 'img.layerstack__layer[src*="L1.1-site-outline"]'

/** How far the Region is zoomed against its opening view (1 at the opening view). */
export function zoomNow(): number | undefined {
  const site = document.querySelector<HTMLImageElement>(SITE)
  const map = site?.closest<HTMLElement>('.leaflet-container')
  if (!site?.naturalWidth || !map) return undefined
  const drawn = site.getBoundingClientRect().width / site.naturalWidth
  const opening = Math.max(map.clientWidth / site.naturalWidth, map.clientHeight / site.naturalHeight)
  return drawn / opening
}

function zoomIn(mark: HTMLElement) {
  const zoom = zoomNow()
  const dot = mark.querySelector('.place-mark__dot')?.getBoundingClientRect()
  const map = document.querySelector<HTMLElement>('.leaflet-container')
  if (zoom === undefined || zoom >= CLOSE_ENOUGH * 0.97 || !dot || !map) return
  map.dispatchEvent(
    new WheelEvent('wheel', {
      deltaY: -100,
      clientX: dot.x + dot.width / 2,
      clientY: dot.y + dot.height / 2,
      bubbles: true,
      cancelable: true,
    }),
  )
}

export function startZoomOnChoose() {
  document.addEventListener(
    'click',
    (event) => {
      const mark = (event.target as Element | null)?.closest<HTMLElement>('.place-mark')
      // Only a place being chosen, not one being let go.
      if (!mark || mark.getAttribute('aria-pressed') === 'true') return
      const id = mark.dataset['member']
      if (!id || !ZOOMS.has(id)) return
      setTimeout(() => {
        const chosen = document.querySelector<HTMLElement>(`.place-mark[data-member="${id}"]`)
        if (chosen?.getAttribute('aria-pressed') === 'true') zoomIn(chosen)
      }, 60)
    },
    true,
  )
}
