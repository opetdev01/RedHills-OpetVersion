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

export const UNIT_STATUSES = ['available', 'reserved', 'sold', 'blocked'] as const
export type UnitStatus = (typeof UNIT_STATUSES)[number]

export const PLACEHOLDER_UNITS: Readonly<Record<string, { type: UnitType; area: number; status: UnitStatus }>> = {
  b01: { type: 'type-a', area: 120, status: 'available' },
  b02: { type: 'type-b', area: 165, status: 'available' },
  b03: { type: 'type-c', area: 210, status: 'reserved' },
  b04: { type: 'type-a', area: 120, status: 'available' },
  b05: { type: 'type-b', area: 165, status: 'sold' },
  b06: { type: 'type-c', area: 210, status: 'available' },
  b07: { type: 'type-a', area: 120, status: 'reserved' },
  b08: { type: 'type-b', area: 165, status: 'available' },
  b09: { type: 'type-c', area: 210, status: 'sold' },
  b10: { type: 'type-a', area: 120, status: 'available' },
  b11: { type: 'type-b', area: 165, status: 'available' },
}
