import floorPlans from '@project/data/floor-plans.json' with { type: 'json' }

/**
 * TRIAL (the user, 2026-12-30): a made-up price on every flat, so the sample
 * payment plan (project/presentation.ts) opens on each one. Never the sales
 * sheet, and no sale status: every flat is handed to the map as available,
 * and the map shows no status (src/theme/red-hills.css).
 *
 * Each price is the flat's measured area at one made-up rate, so the review
 * film's flat (80 m²) keeps its 5,000,000 EGP. A flat with no area gets no
 * price, and so no payment plan. Replace with the client's own prices, or take
 * out, before the client relies on it.
 */
const TRIAL_EGP_PER_M2 = 62_500

type Apartment = { number: number; area?: number }
type Plan = { buildings: string[]; floors: { unitLevel: string; apartments?: Apartment[] }[] }

const units = Object.values(floorPlans as unknown as Record<string, Plan>).flatMap((plan) =>
  plan.buildings.flatMap((building) =>
    plan.floors.flatMap((floor) =>
      (floor.apartments ?? []).flatMap((apartment) =>
        apartment.area
          ? [
              {
                building,
                level: floor.unitLevel,
                flat: apartment.number,
                status: 'available' as const,
                price: { amount: Math.round(apartment.area * TRIAL_EGP_PER_M2), currency: 'EGP' },
              },
            ]
          : [],
      ),
    ),
  ),
)

export const TRIAL_PRICES = {
  generatedAt: new Date().toISOString(),
  records: [],
  units,
}
