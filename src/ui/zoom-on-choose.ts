import { toDeepest } from './zoom-steps.ts'

/**
 * Choosing one of the places round the site's logo zooms the map all the
 * way in on it (Nour, 2026-11-18; the user, 2026-11-29: "el icons el 7awlen
 * redhills bas homa el lma ados 3alehom el map tb2a zoomed to the max";
 * Banque Misr and the bus station with them, the user, 2026-12-20).
 *
 * The engine flies to a chosen building (`selection.zoomTo`) but not to a
 * chosen place, so this does it from outside: when one of these place marks is
 * pressed and becomes chosen, the map goes to the Region's deepest stop
 * (src/ui/zoom-steps.ts) about that place's dot, as a mouse wheel over the dot
 * would. A map already there stays as it is; nothing ever zooms out. The places
 * further down the coast are chosen where they are.
 *
 * A stopgap until the engine can fly to a chosen place: it leans on the map
 * zooming round the point under a wheel, and is the first thing to remove then.
 */

const ZOOMS = new Set(['pharaonic-gate', 'old-town', 'arrival-piazza', 'new-marina', 'banque-misr', 'bus-station'])

function zoomIn(mark: HTMLElement) {
  const dot = mark.querySelector('.place-mark__dot')?.getBoundingClientRect()
  if (dot) toDeepest({ x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 })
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
