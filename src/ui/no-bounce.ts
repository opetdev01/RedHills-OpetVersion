import { Map as LeafletMap } from 'leaflet'

/**
 * A pinch stops at the map's zoom floor, rather than going past it and springing back
 * (the user, 2026-12-03: "on the phone's masterplan, lock the zoom out: no black round
 * it"). Leaflet lets a pinch run past its limits by default; past the floor the picture
 * no longer covers the screen, and the black behind showed until it sprang back. The
 * engine sets no such option of its own, so the default is changed before any map is made.
 */
export function stopZoomBounce() {
  LeafletMap.mergeOptions({ bounceAtZoomLimits: false })
}
