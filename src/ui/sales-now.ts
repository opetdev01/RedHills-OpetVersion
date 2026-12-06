import { useSyncExternalStore } from 'react'
import type { AvailabilitySnapshot } from 'map-engine/core'
import floorPlans from '@project/data/floor-plans.json' with { type: 'json' }

/**
 * The sales snapshot the map is drawn with now (src/main.tsx), joined to the flats
 * on the floor plans: every flat once, its kind, area and status. The engine's
 * `Index` slot is not handed the snapshot, so main.tsx hands it here each time it
 * draws.
 *
 * One flat, one home (the review, 2026-12-06: "building 8's figures are wrong, 41
 * against 43"): the sales data lists a duplex once on each floor it is drawn on, as
 * the engine's refresh job asks, so counting its rows counts each duplex twice.
 * Here a flat is known by its code, so a duplex is counted once, on its lower
 * floor. The masterplan's filter, the building's card and Compare all count from
 * this, so they agree.
 */
type Units = NonNullable<AvailabilitySnapshot['units']>
export type Status = Units[number]['status']

export interface HomeNow {
  readonly building: string
  readonly code: string
  readonly type?: string | undefined
  readonly area?: number | undefined
  /** Absent where the sales data does not list it. */
  readonly status?: Status | undefined
}

type Plans = Readonly<
  Record<string, { floors: readonly { unitLevel?: string; apartments: Readonly<Record<string, { number: number; code?: string; type?: string; area?: number }>> }[] }>
>

function join(units: Units | undefined): readonly HomeNow[] {
  const statusOf = new Map<string, Status>()
  for (const unit of units ?? []) statusOf.set(`${unit.building}|${unit.level}|${unit.flat}`, unit.status)
  const seen = new Set<string>()
  const out: HomeNow[] = []
  for (const [building, { floors }] of Object.entries(floorPlans as unknown as Plans))
    for (const floor of floors)
      for (const flat of Object.values(floor.apartments)) {
        if (!flat.code || seen.has(flat.code)) continue
        seen.add(flat.code)
        const status = statusOf.get(`${building}|${floor.unitLevel}|${flat.number}`)
        out.push({ building, code: flat.code, type: flat.type, area: flat.area, status })
      }
  return out
}

let units: Units | undefined
let homes: readonly HomeNow[] = join(undefined)
let byCode: ReadonlyMap<string, HomeNow> = new Map(homes.map((home) => [home.code, home]))
const listeners = new Set<() => void>()

export function setSalesNow(snapshot: AvailabilitySnapshot | undefined) {
  const next = snapshot?.units
  if (next === units) return
  units = next
  homes = join(units)
  byCode = new Map(homes.map((home) => [home.code, home]))
  for (const listener of listeners) listener()
}

/** Every flat once, with its status where the sales data gives one. */
export function useHomesNow(): readonly HomeNow[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => homes,
  )
}

/** A flat's status now, by its code, for code outside React. */
export const statusOfCode = (code: string): Status | undefined => byCode.get(code)?.status

/** How many of a building's flats are in each status; none where the sales data lists none of them. */
export function statusCounts(all: readonly HomeNow[], building: string): Partial<Record<Status, number>> | undefined {
  // Every status the sales data knows, zero a true count (none left).
  const counts: Partial<Record<Status, number>> = { available: 0, reserved: 0, sold: 0 }
  let any = false
  for (const home of all)
    if (home.building === building && home.status) {
      counts[home.status] = (counts[home.status] ?? 0) + 1
      any = true
    }
  return any ? counts : undefined
}
