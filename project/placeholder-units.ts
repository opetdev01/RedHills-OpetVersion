/**
 * PLACEHOLDER figures for Phase 01's eleven buildings (2026-11-19), so the
 * unit card and the filters can be seen working before the client's data
 * arrives. None of this is true: the types, the areas and the sales status
 * are invented, and each unit code (in `strings/`) is made up from the
 * building's number.
 *
 * When the real data comes: the types and areas go into this table (or
 * straight into `delivery.ts`), and the status comes from the client's sales
 * system through the engine's availability feature, at which point
 * `status` here is deleted.
 */
export const UNIT_TYPES = ['type-a', 'type-b', 'type-c'] as const
export type UnitType = (typeof UNIT_TYPES)[number]

/** What each building is: a unit type, or the hotel (Nour, 2026-11-24), which is not for sale and is not filtered. */
export const BUILDING_KINDS = [...UNIT_TYPES, 'hotel'] as const
export type BuildingKind = (typeof BUILDING_KINDS)[number]

export const UNIT_STATUSES = ['available', 'reserved', 'sold', 'blocked'] as const
export type UnitStatus = (typeof UNIT_STATUSES)[number]

/*
 * Each building's type as Nour marked them on the masterplan (2026-11-25): Type A
 * the four slim blocks round the pools, Type B the back row, the block by the gate
 * and the large block by the cul-de-sac, Type C the block beside it, and the large
 * white building with balconies the hotel. The areas and statuses stay invented;
 * the hotel has neither, so it shows none.
 */
export const PLACEHOLDER_UNITS: Readonly<Record<string, { type: BuildingKind; area?: number; status?: UnitStatus }>> = {
  b01: { type: 'type-a', area: 120, status: 'available' },
  b02: { type: 'type-c', area: 210, status: 'available' },
  b03: { type: 'type-b', area: 165, status: 'reserved' },
  b04: { type: 'type-a', area: 120, status: 'available' },
  b05: { type: 'type-a', area: 120, status: 'sold' },
  b06: { type: 'type-a', area: 120, status: 'available' },
  b07: { type: 'type-b', area: 165, status: 'reserved' },
  b08: { type: 'type-b', area: 165, status: 'available' },
  b09: { type: 'type-b', area: 165, status: 'sold' },
  b10: { type: 'type-b', area: 165, status: 'available' },
  b11: { type: 'hotel' },
}
