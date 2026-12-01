import { Map as LeafletMap, latLngBounds, type LatLng } from 'leaflet'
import { watchAltitude } from './zoom-steps.ts'

/**
 * Zoomed in on the masterplan, the visitor moves only inside the picture it
 * opened on (the user, 2026-12-01: "mahma 3mlt zoom afdl ma nafs el ratio bta3
 * el masterplan awl ma btft7"): the renders are square, the screen is not, so
 * the opening view is a band across the middle of each, and nothing above or
 * below that band is ever shown.
 *
 * **A stopgap, from outside the engine.** The engine's `pan: 'locked'` holds a
 * view at its opening zoom only; once zoomed in it lets the visitor reach the
 * whole picture (`MapView.tsx`, `lockToZoom`), and has no setting to keep them
 * inside the opening view. So every map is caught as Leaflet makes it, and after
 * each zoom or resize on the masterplan its boundary is set back to the opening
 * view: the window's worth of picture at the opening zoom, round the picture's
 * middle, measured from the map itself, never typed. When the engine gains such
 * a setting, this file goes and the setting replaces it.
 */
const KEPT: readonly string[] = ['masterplan']

let altitude: string | undefined

export function startPanBounds() {
  watchAltitude((id) => {
    altitude = id
  })

  LeafletMap.addInitHook(function (this: LeafletMap) {
    const map = this
    /** The picture's middle, read while the map stands at its opening view. */
    let middle: LatLng | undefined
    // A map taken away (going between pages) before a waiting `keep` runs has no panes left to read.
    let gone = false
    map.on('unload', () => {
      gone = true
    })

    const keep = () => {
      if (gone || map.getSize().x === 0) return
      const opening = map.getMinZoom()
      if (map.getZoom() <= opening + 1e-3) {
        // At the opening view the engine holds the map still itself; only remember where it stands.
        middle = map.getCenter()
        return
      }
      if (!middle || !KEPT.includes(altitude ?? '')) return
      const centre = map.project(middle, opening)
      const half = map.getSize().divideBy(2)
      map.setMaxBounds(latLngBounds(map.unproject(centre.subtract(half), opening), map.unproject(centre.add(half), opening)))
    }

    // After the engine's own handlers for the same events, which open the whole picture once zoomed in.
    const later = () => window.setTimeout(keep)
    map.on('load zoomend moveend resize', later)
    map.whenReady(later)
  })
}
