import { useEffect, useMemo, useRef, useState } from 'react'
import type { BuildingIndexProps } from 'map-engine/core'
import { PLACEHOLDER_UNITS, UNIT_STATUSES, type UnitStatus } from '@project/placeholder-units.ts'
import { redHillsMapPresentation } from '@project/presentation.ts'
import { useAltitude } from './zoom-steps.ts'
import { useKeptFlats } from './flat-store.ts'
import { AREA_SPAN, AreaRange, type Span } from './AreaRange.tsx'
import { FLAT_FIGURES } from './flat-figures.ts'
import { useSalesUnits } from './sales-now.ts'
import './UnitFilters.css'

/**
 * The unit filters and the status badges (2026-11-19), in the engine's
 * `Index` slot — the one handed the buildings, the highlight and the badges.
 *
 * On the masterplan only, under the ladder: one button, Filter units, opening
 * a white panel as Nour's picture (2026-11-23): Find your unit; the unit
 * types as capsules; the availabilities as ticked boxes, each with its
 * status's colour; then Show N units. A choice lights what matches at once
 * (Nour, 2026-11-23); Show N units, counting them, only closes the panel. Choices in one row widen the set (Type
 * A or Type B); the two rows narrow it (Type A and available). The lit units
 * are brought into view by the engine's highlight and the rest recede.
 * Nothing chosen, nothing lit. The button is filled deep blue while a filter
 * is on; Clear beside it puts it away.
 *
 * Each building wears its status as a badge. The statuses are placeholders
 * (`project/placeholder-units.ts`) until the sales system is connected.
 */
const ALTITUDE = 'masterplan'

/*
 * The kinds of flat, as the floor plans name them (the user, 2026-11-25: "like
 * inside, in the floor plans"): Studio, 1 bedroom… in the plans' own order and
 * words (presentation.floorPlans.wordKeys), only those the delivered plans
 * have. A building passes a kind when one of its flats is of it.
 */
const KIND_KEYS: Readonly<Record<string, string>> = redHillsMapPresentation.floorPlans?.wordKeys ?? {}
/** The favourites' heart, filled and drawn in the middle of its own box, for a building's badge (Nour, 2026-12-02). */
const HEART_ICON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='2.6 3.25 18.8 18.8'%3E%3Cpath fill='black' d='M12 20.3 4.6 13a4.7 4.7 0 0 1 6.6-6.7l.8.8.8-.8a4.7 4.7 0 0 1 6.6 6.7z'/%3E%3C/svg%3E")`
const PLANNED = new Set(Object.values(FLAT_FIGURES).flatMap((flats) => [...flats.types]))
const FLAT_KINDS = [...Object.keys(KIND_KEYS).filter((kind) => PLANNED.has(kind)), ...[...PLANNED].filter((kind) => !(kind in KIND_KEYS))]

function toggle<T>(set: ReadonlySet<T>, item: T): Set<T> {
  const next = new Set(set)
  if (next.has(item)) next.delete(item)
  else next.add(item)
  return next
}

export function UnitFilters({ entries, highlighted, onHighlight, onClearHighlight, onBadges, label }: BuildingIndexProps) {
  const showing = useAltitude() === ALTITUDE
  // What is lit on the map.
  const [types, setTypes] = useState<ReadonlySet<string>>(new Set())
  const [statuses, setStatuses] = useState<ReadonlySet<UnitStatus>>(new Set())
  const [open, setOpen] = useState(false)
  /* The area wanted (the user, 2026-11-25): undefined while the whole span is let through. */
  const [area, setArea] = useState<Span | undefined>(undefined)

  // Each building's status as its badge, in the visitor's language.
  const statusWords = useMemo(() => Object.fromEntries(UNIT_STATUSES.map((s) => [s, label(`unit.status.${s}`)])), [label])

  /*
   * A building passes the area when one of its flats does: its smallest to
   * largest flat (src/ui/flat-figures.ts) reaches into the span. A building
   * whose plans were not delivered has no flats to measure, so a narrowed area
   * leaves it out.
   */
  const inArea = (id: string, span: Span | undefined) => {
    if (!span) return true
    const flats = FLAT_FIGURES[id]
    return flats !== undefined && flats.smallest <= span[1] && flats.largest >= span[0]
  }
  const hasKind = (id: string, kinds: ReadonlySet<string>) => {
    if (kinds.size === 0) return true
    const flats = FLAT_FIGURES[id]
    return flats !== undefined && [...kinds].some((kind) => flats.types.has(kind))
  }
  /*
   * How many of each building's homes are in each status, from the sales snapshot's
   * homes (src/ui/sales-now.ts), as its card counts them (the user, 2026-12-03:
   * "above each building, exactly how many are available"). A building passes a
   * status when one of its homes is in it; a building the snapshot does not list
   * has no count, and a chosen status leaves it out. The sales data knows no
   * Blocked, so Blocked lights nothing until it does.
   */
  const units = useSalesUnits()
  const inStatus = useMemo(() => {
    const out: Record<string, Partial<Record<UnitStatus, number>>> = {}
    for (const unit of units ?? []) {
      const counts = (out[unit.building] ??= {})
      counts[unit.status] = (counts[unit.status] ?? 0) + 1
    }
    return out
  }, [units])
  const homesIn = (id: string, status: UnitStatus) => inStatus[id]?.[status] ?? 0
  const matching = (byKind: ReadonlySet<string>, byStatus: ReadonlySet<UnitStatus>, byArea: Span | undefined) =>
    entries
      .filter((entry) => {
        const inStatuses = byStatus.size === 0 || [...byStatus].some((status) => homesIn(entry.id, status) > 0)
        return hasKind(entry.id, byKind) && inStatuses && inArea(entry.id, byArea)
      })
      .map((entry) => entry.id)

  const filtering = types.size > 0 || statuses.size > 0 || area !== undefined
  const matches = useMemo(() => matching(types, statuses, area), [entries, types, statuses, area, inStatus]) // eslint-disable-line react-hooks/exhaustive-deps
  const matchKey = matches.join(' ')

  /*
   * Each building's status as its badge, in the visitor's language — only
   * once a status is chosen in the filter, and only on the buildings it lights
   * (the user, 2026-11-25): with none chosen the masterplan wears no badges.
   */
  /*
   * With a kind of flat or an area chosen, each lit building's badge also says
   * how many of its flats pass (the user, 2026-11-25): "Studio · 4", or
   * "Apartments · 10" for more than one kind, counted from its floor plans
   * (src/ui/flat-figures.ts). The words are the kinds' and the card's own.
   */
  const { favourites } = useKeptFlats()
  const lovedBuildings = [...new Set(favourites.map((ref) => ref.building))].sort().join(' ')
  const counted = (id: string): string | undefined => {
    if (types.size === 0 && area === undefined) return undefined
    const flats = FLAT_FIGURES[id]
    if (!flats) return undefined
    const count = flats.homes.filter(
      (home) =>
        (types.size === 0 || (home.type !== undefined && types.has(home.type))) &&
        (area === undefined || (home.area !== undefined && home.area >= area[0] && home.area <= area[1])),
    ).length
    const only = types.size === 1 ? [...types][0]! : undefined
    const what = only ? (KIND_KEYS[only] ? label(KIND_KEYS[only]) : only) : label('unit.card.flats')
    return `${what} · ${count.toLocaleString(document.documentElement.lang || undefined)}`
  }
  useEffect(() => {
    const badges: Record<string, string> = {}
    if (showing && (statuses.size > 0 || types.size > 0 || area !== undefined)) {
      const lit = new Set(matchKey.split(' '))
      for (const entry of entries) {
        if (!lit.has(entry.id)) continue
        // The chosen status and how many of the building's homes are in it: "Available · 12".
        const said = [...statuses].map((status) => `${statusWords[status]} · ${homesIn(entry.id, status).toLocaleString(document.documentElement.lang || undefined)}`)
        const words = [...said, counted(entry.id)].filter(Boolean)
        if (words.length > 0) badges[entry.id] = words.join(' · ')
      }
    }
    /*
     * A building holding a favourite flat wears a heart on the masterplan (Nour, 2026-11-26),
     * before its other words or alone; the favourites are the floor plans' (src/ui/flat-store.ts).
     */
    if (showing)
      for (const id of lovedBuildings.split(' ').filter(Boolean)) badges[id] = badges[id] ? '♥ ' + badges[id] : '♥'
    onBadges(badges)
    return () => onBadges({})
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `counted` reads types, area and the words
  }, [entries, onBadges, statusWords, showing, statuses, types, area, matchKey, label, lovedBuildings, inStatus])

  // Light what matches; put the light away when nothing is chosen, nothing matches, or the masterplan is left.
  useEffect(() => {
    if (!showing || !filtering || matchKey === '') onClearHighlight()
    else onHighlight(matchKey.split(' '))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the set is `matchKey`; the callbacks are the engine's
  }, [showing, filtering, matchKey])

  /*
   * A highlight put away by the map itself (Escape, a click on empty picture) is lit
   * again: the choices stay until the visitor clears them with Clear filters or Clear
   * (Nour, 2026-11-26; it cleared them with it before).
   */
  useEffect(() => {
    if (showing && filtering && matchKey !== '' && highlighted.length === 0) onHighlight(matchKey.split(' '))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of what the map has lit
  }, [highlighted])

  /*
   * The panel stays open while the visitor works the map (Nour, 2026-11-24):
   * only Show N units or the Filter units button closes it — and Escape, for
   * a keyboard. What is chosen stays lit.
   */
  const home = useRef<HTMLDivElement>(null)
  const openPanel = () => setOpen(true)
  useEffect(() => {
    if (!open) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [open])
  useEffect(() => {
    if (!showing) setOpen(false)
  }, [showing])

  // Nothing to filter on a masterplan with no buildings yet (2026-11-23).
  if (!showing || entries.length === 0) return null

  const locale = document.documentElement.lang || undefined
  /*
   * "Show N units", in the visitor's language and its plural form: each
   * language gives every form it has (project/strings/), # where the number goes.
   */
  const showWords = (count: number) =>
    label(`unit.filters.show.${new Intl.PluralRules(locale).select(count)}`).replace('#', count.toLocaleString(locale))

  return (
    <div className="unit-filters" data-map-cover="" ref={home}>
      <div className="unit-filters__bar">
        <button
          type="button"
          className="unit-filters__open"
          aria-expanded={open}
          aria-controls="unit-filters-panel"
          data-chosen={filtering ? '' : undefined}
          onClick={() => (open ? setOpen(false) : openPanel())}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
          {label('unit.filters.open')}
        </button>
        {filtering ? (
          <button
            type="button"
            className="unit-filters__clear"
            onClick={() => {
              setTypes(new Set())
              setStatuses(new Set())
              setArea(undefined)
            }}
          >
            {label('unit.filters.clear')}
          </button>
        ) : null}
      </div>

      {open ? (
        <section className="unit-filters__panel" id="unit-filters-panel" aria-labelledby="unit-filters-heading">
          <div className="unit-filters__head">
            <h2 className="unit-filters__heading" id="unit-filters-heading">
              {label('unit.filters.heading')}
            </h2>
            {/* Clear filters (Nour, 2026-11-23): every choice off, in the panel and on the map; the panel stays open. */}
            {filtering ? (
              <button
                type="button"
                className="unit-filters__clear-all"
                onClick={() => {
                  setTypes(new Set())
                  setStatuses(new Set())
                  setArea(undefined)
                }}
              >
                {label('unit.filters.clear-all')}
              </button>
            ) : null}
            {/* A phone's close: there the panel is a sheet over the whole map (Nour, 2026-11-29, direction A). */}
            <button type="button" className="unit-filters__close" aria-label={label('unit.card.close')} onClick={() => setOpen(false)}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>

          {/* The choices: one box, so on a short screen they scroll above Show … units (red-hills.css); elsewhere it is no box at all. */}
          <div className="unit-filters__choices">
          <fieldset className="unit-filters__group">
            <legend>{label('unit.filters.type')}</legend>
            <div className="unit-filters__chips">
              {FLAT_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className="unit-filters__chip"
                  data-kind=""
                  aria-pressed={types.has(kind)}
                  onClick={() => setTypes((was) => toggle(was, kind))}
                >
                  {KIND_KEYS[kind] ? label(KIND_KEYS[kind]) : kind}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="unit-filters__group">
            <legend>{label('unit.filters.availability')}</legend>
            <div className="unit-filters__checks">
              {UNIT_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  className="unit-filters__item"
                  data-status={status}
                  aria-pressed={statuses.has(status)}
                  /* One status at a time (the user, 2026-11-26): pressing one lets the others go; pressing it again lets it go. */
                  onClick={() => setStatuses((was) => (was.has(status) ? new Set() : new Set([status])))}
                >
                  <span className="unit-filters__tick" aria-hidden="true">
                    <svg viewBox="0 0 24 24">
                      <path d="m5.5 12.5 4 4 9-9" />
                    </svg>
                  </span>
                  {label(`unit.status.${status}`)}
                </button>
              ))}
            </div>
          </fieldset>

          {AREA_SPAN ? (
            <fieldset className="unit-filters__group">
              <legend>{label('unit.filters.area')}</legend>
              <AreaRange span={AREA_SPAN} value={area ?? AREA_SPAN} unit={label('unit.card.area-unit')} label={label} onChange={(next) => setArea(next[0] === AREA_SPAN![0] && next[1] === AREA_SPAN![1] ? undefined : next)} />
            </fieldset>
          ) : null}
          </div>

          <button type="button" className="unit-filters__show" onClick={() => setOpen(false)}>
            {/* Nothing chosen, nothing shown: Show 0 units (Nour, 2026-11-24). */}
            {!filtering ? showWords(0) : matches.length === 0 ? label('unit.filters.none') : showWords(matches.length)}
          </button>
        </section>
      ) : null}

      {/* The badges are drawn by the engine with only the building's id on them; this colours each by its status. */}
      <style>
        {/* With a status chosen, every badge counts homes in it, so wears its colour. */}
        {entries
          .map((entry) => [entry.id, statuses.size > 0 ? [...statuses][0] : PLACEHOLDER_UNITS[entry.id]?.status] as const)
          .filter(([, status]) => status)
          .map(([id, status]) => `.map-badge[data-badge='${id}']{--badge-status:var(--unit-${status})}`)
          .join('')}
        {/* A badge that only counts flats, with no status chosen, wears no status dot (the user, 2026-11-25). */}
        {statuses.size === 0 ? '.map-badge::before{display:none}' : ''}
        {/*
         * A heart alone (a building holding a favourite, with no words beside it) is drawn
         * larger in its round badge (Nour, 2026-12-02: "the heart is very small for the
         * circle"): no filter chosen, or the building not among those lit.
         */}
        {lovedBuildings
          .split(' ')
          .filter((id) => id && (!(statuses.size > 0 || types.size > 0 || area !== undefined) || !matchKey.split(' ').includes(id)))
          .map(
            (id) =>
              `.map-badge[data-badge='${id}']{font-size:0;color:transparent;inline-size:var(--bh);padding:0;gap:0}` +
              // No status dot beside a heart alone (the building is not among those the filter lights): the heart only.
              `.map-badge[data-badge='${id}']::before{display:none}` +
              `.map-badge[data-badge='${id}']::after{content:'';inline-size:calc(0.5 * var(--bh));block-size:calc(0.5 * var(--bh));background:var(--rh-navy);mask:${HEART_ICON} center / contain no-repeat}`,
          )
          .join('')}
        {/*
         * Every building wears its type's colour at all times (Nour, 2026-11-23; 2026-11-25: set
         * only while lit or chosen, a building let go faded out in the engine's blue). The engine's
         * outline knows the building by its name only, so the name, in the
         * visitor's language, finds it.
         */}
        {entries
          .filter((entry) => entry.type)
          .map(
            (entry) =>
              `#root .mapview__hotspot[aria-label=${JSON.stringify(label(entry.nameKey))}]{--land:var(--unit-${entry.type!.id})}`,
          )
          .join('')}
      </style>
    </div>
  )
}
