import { useSyncExternalStore } from 'react'
import type { AvailabilitySnapshot } from 'map-engine/core'

/**
 * The sales snapshot the map is drawn with now (src/main.tsx), for the masterplan's
 * filter (the user, 2026-12-03: "above each building, exactly how many are available"):
 * the engine's `Index` slot is not handed the snapshot, so main.tsx hands it here each
 * time it draws, and the filter counts each building's homes in a status from its
 * `units`, as the building's card does. No snapshot, no counts.
 */
type Units = NonNullable<AvailabilitySnapshot['units']>

let units: Units | undefined
const listeners = new Set<() => void>()

export function setSalesNow(snapshot: AvailabilitySnapshot | undefined) {
  const next = snapshot?.units
  if (next === units) return
  units = next
  for (const listener of listeners) listener()
}

export function useSalesUnits(): Units | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => units,
  )
}
