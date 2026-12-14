import { LatLngBounds, Map as LeafletMap } from 'leaflet'

/**
 * On a phone, the Location view goes no further right than it opens (the user,
 * 2026-12-03, two phone pictures: "no further right than this; left as it is"). The
 * picture runs far out to sea on the right, where there is nothing to see.
 *
 * Nothing typed: the right edge is the opening view's own, read off the map the moment
 * the visitor first touches it (a finger, the mouse, the wheel) — the view exactly as it
 * opened, whatever the engine did to settle it; up, down and left keep the engine's
 * edges (the whole picture). Only while the region is shown (the top bar's `data-altitude`), and only
 * on a screen held upright, as the masterplan's sliding is (src/composition.ts).
 */
const upright = () => window.matchMedia('(orientation: portrait)').matches
const onRegion = () => document.querySelector('.breadcrumb-bar')?.getAttribute('data-altitude') === 'region'

const kept = new WeakMap<LeafletMap, { whole: LatLngBounds; east?: number }>()

function hold(map: LeafletMap) {
  const own = kept.get(map)
  if (!own) return
  if (!upright() || !onRegion()) {
    if (own.east !== undefined && map.options.maxBounds !== own.whole) map.setMaxBounds(own.whole)
    return
  }
  if (own.east === undefined) return
  const tight = new LatLngBounds(own.whole.getSouthWest(), [own.whole.getNorth(), Math.min(own.east, own.whole.getEast())])
  const now = map.options.maxBounds as LatLngBounds | undefined
  if (!now || !now.equals(tight)) map.setMaxBounds(tight)
}

export function startRegionEdge() {
  LeafletMap.addInitHook(function (this: LeafletMap) {
    const map = this
    const whole = map.options.maxBounds
    if (!whole) return
    kept.set(map, { whole: whole instanceof LatLngBounds ? whole : new LatLngBounds(whole as never) })
    map.on('moveend zoomend', () => hold(map))
    // The first touch, before the map moves for it: the opening view's right edge.
    const first = () => {
      const own = kept.get(map)
      if (!own || own.east !== undefined || !upright() || !onRegion()) return
      own.east = map.getBounds().getEast()
      hold(map)
    }
    const box = map.getContainer()
    for (const type of ['pointerdown', 'touchstart', 'wheel'] as const) box.addEventListener(type, first, { capture: true, passive: true })
    // The next view's map is drawn in the same box: a map taken away stops listening there.
    map.on('unload', () => {
      for (const type of ['pointerdown', 'touchstart', 'wheel'] as const) box.removeEventListener(type, first, { capture: true })
    })
  })
}
