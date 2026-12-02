import { useSyncExternalStore } from 'react'
import floorPlans from '@project/data/floor-plans.json' with { type: 'json' }
import sheets from '../../assets/floor-plans/units.json' with { type: 'json' }

/**
 * The flats a visitor keeps (Nour, 2026-11-26): favourites and those to compare, as
 * the engine's floor plans keep them, for the project's own Favourites and Compare
 * cards on the masterplan and over the plans (src/ui/FlatLists.tsx), and the heart
 * on a building that holds a favourite (src/ui/UnitFilters.tsx).
 *
 * The engine keeps them in the browser under its own names, favourites for good
 * and the comparison for the visit, as { building, floor, flat } (map-engine's
 * FloorPlansScreen). While the plans are open the engine holds them and writes
 * them back as they change; this reads them as they stand. Nothing is typed: a
 * flat's code, kind, area and view are the project's floor plans', its status the
 * client's unit sheets'.
 */
export interface FlatRef {
  readonly building: string
  readonly floor: number
  readonly flat: number
}

const FAVOURITES = 'map-engine.favourite-flats'
const COMPARED = 'map-engine.compared-flats'

const isRef = (value: unknown): value is FlatRef =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as FlatRef).building === 'string' &&
  Number.isInteger((value as FlatRef).floor) &&
  Number.isInteger((value as FlatRef).flat)

function read(storage: () => Storage, key: string): string {
  try {
    return storage().getItem(key) ?? '[]'
  } catch {
    return '[]'
  }
}

function parse(text: string): FlatRef[] {
  try {
    const value = JSON.parse(text) as unknown
    return Array.isArray(value) ? value.filter(isRef) : []
  } catch {
    return []
  }
}

/* What is kept, as text, so a look that finds nothing new changes nothing. */
let kept = { favourites: '', compared: '' }
let lists: { favourites: FlatRef[]; compared: FlatRef[] } = { favourites: [], compared: [] }

function look() {
  const favourites = read(() => window.localStorage, FAVOURITES)
  const compared = read(() => window.sessionStorage, COMPARED)
  if (favourites === kept.favourites && compared === kept.compared) return false
  kept = { favourites, compared }
  lists = { favourites: parse(favourites), compared: parse(compared) }
  return true
}

const listeners = new Set<() => void>()
let timer: number | undefined

const tell = () => {
  if (look()) for (const each of listeners) each()
}

/*
 * A press anywhere may have put a flat in a list (Add to compare, the heart): looked at
 * at once, the frame after the engine has written it, and once more a moment later
 * (the user, 2026-12-02: Compare "byzhar met25ar wa sa3at msh byzhar asln 3'er lma 25od
 * action tany" — with only the look twice a second, Compare stayed shut, or opened on a
 * list it still read as empty and closed at once).
 */
const soon = () => {
  requestAnimationFrame(tell)
  // The card's buttons press the engine's a moment later (src/ui/plan-layout.ts): looked at again as it does.
  for (const ms of [120, 300, 600]) window.setTimeout(tell, ms)
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    document.addEventListener('click', soon, true)
    window.addEventListener('storage', soon)
  }
  listeners.add(listener)
  // And a look twice a second, for anything the engine writes without a press.
  timer ??= window.setInterval(tell, 500)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      document.removeEventListener('click', soon, true)
      window.removeEventListener('storage', soon)
      if (timer !== undefined) window.clearInterval(timer)
      timer = undefined
    }
  }
}

export function useKeptFlats(): { favourites: readonly FlatRef[]; compared: readonly FlatRef[] } {
  return useSyncExternalStore(subscribe, () => {
    look()
    return lists
  })
}

/** Let one flat go from a list, where the plans are closed and nothing else holds it. */
export function letGo(list: 'favourites' | 'compared', ref: FlatRef) {
  const [storage, key] = list === 'favourites' ? [() => window.localStorage, FAVOURITES] : [() => window.sessionStorage, COMPARED]
  const next = parse(read(storage, key)).filter((each) => !same(each, ref))
  try {
    storage().setItem(key, JSON.stringify(next))
  } catch {
    // Storage refused: the list stays as it is.
  }
  tell()
}

export const same = (a: FlatRef, b: FlatRef) => a.building === b.building && a.floor === b.floor && a.flat === b.flat

/** What the cards show of a flat. */
export interface FlatFacts {
  readonly code: string
  readonly type?: string | undefined
  readonly area?: number | undefined
  readonly view?: string | undefined
  readonly status?: string | undefined
  readonly floorKey: string
}

type Plans = Record<string, { floors: { nameKey: string; apartments: Record<string, { number: number; code?: string; type?: string; area?: number; view?: string }> }[] }>
type Sheets = Record<string, { units: { Code?: string; Availability?: string }[] }>

const STATUS_OF_CODE: ReadonlyMap<string, string> = (() => {
  const out = new Map<string, string>()
  for (const { units } of Object.values(sheets as unknown as Sheets))
    for (const unit of units) if (unit.Code && unit.Availability) out.set(unit.Code, unit.Availability.trim().toLowerCase())
  return out
})()

export function factsOf(ref: FlatRef): FlatFacts | undefined {
  const floor = (floorPlans as unknown as Plans)[ref.building]?.floors[ref.floor]
  const flat = floor && Object.values(floor.apartments).find((each) => each.number === ref.flat)
  if (!floor || !flat?.code) return undefined
  return { code: flat.code, type: flat.type, area: flat.area, view: flat.view, status: STATUS_OF_CODE.get(flat.code), floorKey: floor.nameKey }
}

/** The kept flats as they stand now, for code outside React (src/ui/plan-layout.ts). */
export function keptNow(): { favourites: readonly FlatRef[]; compared: readonly FlatRef[] } {
  // A change seen here is told to the lists too: seen here alone, Compare kept its old count until something else redrew it.
  tell()
  return lists
}
