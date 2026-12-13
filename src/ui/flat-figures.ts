import floorPlans from '@project/data/floor-plans.json' with { type: 'json' }

/**
 * Each building's flats, counted from its floor plans (the user, 2026-11-25):
 * how many there are and the smallest and largest area, for the unit card and
 * the area filter. Read from what `npm run scenes` wrote from the client's
 * plans and sheets, so nothing here is typed. A flat drawn on two floors (a
 * duplex villa in B08) is one flat: it is counted once, by its code. A
 * building whose plans were not delivered has no figures, and its card and the
 * filter leave them out rather than show a zero.
 */
export interface FlatFigures {
  readonly flats: number
  readonly smallest: number
  readonly largest: number
  /** The kinds of flat it has, as the client's sheets name them (Studio, 1 BR…). */
  readonly types: ReadonlySet<string>
  /** Each flat once, its kind and area as the sheets give them: for counting the flats a filter lets through. */
  readonly homes: readonly { readonly type?: string | undefined; readonly area?: number | undefined }[]
}

type Plans = Readonly<Record<string, { floors: readonly { apartments: Readonly<Record<string, { code?: string; area?: number; type?: string; facts?: { type?: string; view?: string } }>> }[] }>>

function figuresOf(plans: Plans): Readonly<Record<string, FlatFigures>> {
  const out: Record<string, FlatFigures> = {}
  for (const [building, { floors }] of Object.entries(plans)) {
    const areas = new Map<string, number | undefined>()
    const homes = new Map<string, { type?: string | undefined; area?: number | undefined }>()
    const types = new Set<string>()
    for (const floor of floors)
      for (const flat of Object.values(floor.apartments)) {
        // The engine now keeps a flat's type in its facts (`npm run scenes`, 2026-12-13); older manifests kept it on the flat.
        const type = flat.type ?? flat.facts?.type
        if (flat.code) areas.set(flat.code, flat.area)
        if (flat.code) homes.set(flat.code, { type, area: flat.area })
        if (type) types.add(type)
      }
    const known = [...areas.values()].filter((area): area is number => area !== undefined)
    if (areas.size === 0 || known.length === 0) continue
    out[building] = { flats: areas.size, smallest: Math.min(...known), largest: Math.max(...known), types, homes: [...homes.values()] }
  }
  return out
}

export const FLAT_FIGURES = figuresOf(floorPlans as unknown as Plans)

/** The area range, written as the card and the filter show it: "50–240", or one figure when they are the same. */
export function areaRange({ smallest, largest }: FlatFigures, locale: string | undefined): string {
  const say = (area: number) => area.toLocaleString(locale)
  return smallest === largest ? say(smallest) : `${say(smallest)}–${say(largest)}`
}
