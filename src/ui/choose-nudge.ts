import { LatLngBounds, Map as LeafletMap, point } from 'leaflet'
import { watchAltitude } from './zoom-steps.ts'

/**
 * Choosing a building on the masterplan zooms in very slightly about it, the
 * building staying where it was on the screen, the same on every screen (the user,
 * 2026-12-01: "el3'y fekrt eno yeb2a el building centered 5aly zoom baset bas").
 *
 * The engine's `selection.zoomTo` sizes the building as a share of the view's
 * shorter side, so how far it zooms depends on the screen's shape: on a wide
 * computer screen the building is already that big and nothing moved at all (the
 * user, 2026-12-01: "el zoom bta3 el masterplan bayz"). So this nudges from
 * outside instead: a fixed half step in (about 1.4×) above the opening view, never
 * out, about the building's name point (where the engine rests its label), which
 * stays put. The masterplan's frame (src/ui/pan-bounds.ts) still holds.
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

/** A building was chosen: from the opening view a little closer about it; zoomed in, the camera glides to it. */
export function nudgeTo(building: string) {
  const map = current
  if (!map || !KEPT.includes(altitude ?? '')) return
  const box = map.getContainer()
  const label = box.querySelector<HTMLElement>(`.mapview__label[data-building="${CSS.escape(building)}"]`)
  if (!label) return
  const at = label.getBoundingClientRect()
  const frame = box.getBoundingClientRect()
  const opening = map.getMinZoom()
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pressed = point(at.left - frame.left, at.top - frame.top)
  /*
   * Zoomed in already (after a first building, or by the visitor): the camera glides
   * to the next one at the same zoom (the user, 2026-12-01: "law dost 3ala wa7ed tany
   * el camera tet7rk 3aleh"), its end kept inside the masterplan's frame
   * (src/ui/pan-bounds.ts) so it never shows past the picture or snaps back.
   */
  if (map.getZoom() > opening + 1e-3) {
    const zoom = map.getZoom()
    const target = map.project(map.containerPointToLatLng(pressed), zoom)
    // Set by src/ui/pan-bounds.ts once zoomed in, always as bounds.
    const limit = map.options.maxBounds instanceof LatLngBounds ? map.options.maxBounds : undefined
    let end = target
    if (limit) {
      const half = map.getSize().divideBy(2)
      const low = map.project(limit.getNorthWest(), zoom).add(half)
      const high = map.project(limit.getSouthEast(), zoom).subtract(half)
      end = point(Math.min(Math.max(target.x, low.x), Math.max(low.x, high.x)), Math.min(Math.max(target.y, low.y), Math.max(low.y, high.y)))
    }
    map.panTo(map.unproject(end, zoom), still ? { animate: false } : { duration: 0.6, easeLinearity: 0.3 })
    return
  }
  const zoom = Math.min(map.getMaxZoom(), opening + NUDGE)
  if (zoom <= map.getZoom()) return
  /*
   * In the opening view's pixels: about the name point, as a wheel over it would, then
   * kept inside the opening view (src/ui/pan-bounds.ts), so the move is one smooth
   * step that never shows past the picture's edge and never snaps back after.
   */
  const scale = map.getZoomScale(zoom, opening)
  const half = map.getSize().divideBy(2)
  const middle = map.project(map.getCenter(), opening)
  const under = map.project(map.containerPointToLatLng(pressed), opening)
  const room = half.multiplyBy(1 - 1 / scale)
  const towards = under.add(middle.subtract(under).divideBy(scale))
  const kept = point(
    Math.min(middle.x + room.x, Math.max(middle.x - room.x, towards.x)),
    Math.min(middle.y + room.y, Math.max(middle.y - room.y, towards.y)),
  )
  map.setView(map.unproject(kept, opening), zoom, { animate: !still })
}
