import { Map as LeafletMap, point } from 'leaflet'
import { watchAltitude } from './zoom-steps.ts'

/**
 * Choosing a building on the masterplan brings it to the middle with a very slight
 * zoom (the user, 2026-12-01: "ye7sl zoom baset awy wa yeb2a centerd"), the same
 * on every screen.
 *
 * The engine's `selection.zoomTo` sizes the building as a share of the view's
 * shorter side, so how far it zooms depends on the screen's shape: on a wide
 * computer screen the building is already that big and nothing moved at all (the
 * user, 2026-12-01: "el zoom bta3 el masterplan bayz"). So this nudges from
 * outside instead: a fixed half step in (about 1.4×) above the opening view, never
 * out, about the building's name point (where the engine rests its label). The
 * masterplan's frame (src/ui/pan-bounds.ts) still holds, so a building at the edge
 * comes as near the middle as the frame allows.
 *
 * **A stopgap, from outside the engine.** When the engine can zoom to a chosen
 * building by a fixed step, that setting replaces this file.
 */
const KEPT: readonly string[] = ['masterplan']
/** How far in, in zoom levels above the opening view: half a level, about 1.4×. */
const NUDGE = 0.5

let altitude: string | undefined
let current: LeafletMap | undefined

export function startChooseNudge() {
  watchAltitude((id) => {
    altitude = id
  })
  LeafletMap.addInitHook(function (this: LeafletMap) {
    const map = this
    current = map
    map.on('unload', () => {
      if (current === map) current = undefined
    })
  })
}

/** A building was chosen: bring it to the middle, a little closer. */
export function nudgeTo(building: string) {
  const map = current
  if (!map || !KEPT.includes(altitude ?? '')) return
  const box = map.getContainer()
  const label = box.querySelector<HTMLElement>(`.mapview__label[data-building="${CSS.escape(building)}"]`)
  if (!label) return
  const at = label.getBoundingClientRect()
  const frame = box.getBoundingClientRect()
  const centre = map.containerPointToLatLng(point(at.left - frame.left, at.top - frame.top))
  const zoom = Math.min(map.getMaxZoom(), Math.max(map.getZoom(), map.getMinZoom() + NUDGE))
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  map.flyTo(centre, zoom, still ? { animate: false } : { duration: 0.6 })
}
