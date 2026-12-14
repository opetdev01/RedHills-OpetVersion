import floorPlans from '@project/data/floor-plans.json' with { type: 'json' }

/**
 * Every flat on the floor plans once: its building, code, kind and area. A flat is known
 * by its code, so a duplex, drawn on both its floors, is counted once, on its lower floor
 * (the review, 2026-12-06: "building 8's figures are wrong, 41 against 43"). The
 * masterplan's filter counts from this. Nothing here says what is for sale (the client,
 * 2026-12-14).
 */
export interface Home {
  readonly building: string
  readonly code: string
  readonly type?: string | undefined
  readonly area?: number | undefined
}

type Plans = Readonly<
  Record<string, { floors: readonly { apartments: Readonly<Record<string, { code?: string; type?: string; area?: number; facts?: { type?: string } }>> }[] }>
>

export const HOMES: readonly Home[] = (() => {
  const seen = new Set<string>()
  const out: Home[] = []
  for (const [building, { floors }] of Object.entries(floorPlans as unknown as Plans))
    for (const floor of floors)
      for (const flat of Object.values(floor.apartments)) {
        if (!flat.code || seen.has(flat.code)) continue
        seen.add(flat.code)
        out.push({ building, code: flat.code, type: flat.type ?? flat.facts?.type, area: flat.area })
      }
  return out
})()
