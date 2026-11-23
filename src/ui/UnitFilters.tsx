import { useEffect, useMemo, useRef, useState } from 'react'
import type { BuildingIndexProps } from 'map-engine/core'
import { PLACEHOLDER_UNITS, UNIT_STATUSES, UNIT_TYPES, type UnitStatus, type UnitType } from '@project/placeholder-units.ts'
import { useAltitude } from './zoom-steps.ts'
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

function toggle<T>(set: ReadonlySet<T>, item: T): Set<T> {
  const next = new Set(set)
  if (next.has(item)) next.delete(item)
  else next.add(item)
  return next
}

export function UnitFilters({ entries, highlighted, onHighlight, onClearHighlight, onBadges, label }: BuildingIndexProps) {
  const showing = useAltitude() === ALTITUDE
  // What is lit on the map.
  const [types, setTypes] = useState<ReadonlySet<UnitType>>(new Set())
  const [statuses, setStatuses] = useState<ReadonlySet<UnitStatus>>(new Set())
  const [open, setOpen] = useState(false)

  // Each building's status as its badge, in the visitor's language.
  const statusWords = useMemo(() => Object.fromEntries(UNIT_STATUSES.map((s) => [s, label(`unit.status.${s}`)])), [label])
  useEffect(() => {
    const badges: Record<string, string> = {}
    for (const entry of entries) {
      const status = PLACEHOLDER_UNITS[entry.id]?.status
      if (status) badges[entry.id] = statusWords[status]!
    }
    onBadges(badges)
    return () => onBadges({})
  }, [entries, onBadges, statusWords])

  const matching = (byType: ReadonlySet<UnitType>, byStatus: ReadonlySet<UnitStatus>) =>
    entries
      .filter((entry) => {
        const type = entry.type?.id as UnitType | undefined
        const status = PLACEHOLDER_UNITS[entry.id]?.status
        return (byType.size === 0 || (type && byType.has(type))) && (byStatus.size === 0 || (status && byStatus.has(status)))
      })
      .map((entry) => entry.id)

  const filtering = types.size > 0 || statuses.size > 0
  const matches = useMemo(() => matching(types, statuses), [entries, types, statuses]) // eslint-disable-line react-hooks/exhaustive-deps
  const matchKey = matches.join(' ')

  // Light what matches; put the light away when nothing is chosen, nothing matches, or the masterplan is left.
  useEffect(() => {
    if (!showing || !filtering || matchKey === '') onClearHighlight()
    else onHighlight(matchKey.split(' '))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the set is `matchKey`; the callbacks are the engine's
  }, [showing, filtering, matchKey])

  // A highlight put away by the map itself (Escape, a click on empty picture) clears the choices with it.
  useEffect(() => {
    if (filtering && matchKey !== '' && highlighted.length === 0) {
      setTypes(new Set())
      setStatuses(new Set())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of what the map has lit
  }, [highlighted])

  // A press outside the panel, or Escape, closes it; what is chosen stays lit.
  const home = useRef<HTMLDivElement>(null)
  const openPanel = () => setOpen(true)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!home.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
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
                }}
              >
                {label('unit.filters.clear-all')}
              </button>
            ) : null}
          </div>

          <fieldset className="unit-filters__group">
            <legend>{label('unit.filters.type')}</legend>
            <div className="unit-filters__chips">
              {UNIT_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className="unit-filters__chip"
                  data-type={type}
                  aria-pressed={types.has(type)}
                  onClick={() => setTypes((was) => toggle(was, type))}
                >
                  {label(`unit.type.${type}`)}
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
                  onClick={() => setStatuses((was) => toggle(was, status))}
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

          <button type="button" className="unit-filters__show" onClick={() => setOpen(false)}>
            {filtering && matches.length === 0 ? label('unit.filters.none') : showWords(matches.length)}
          </button>
        </section>
      ) : null}

      {/* The badges are drawn by the engine with only the building's id on them; this colours each by its status. */}
      <style>
        {entries
          .map((entry) => [entry.id, PLACEHOLDER_UNITS[entry.id]?.status] as const)
          .filter(([, status]) => status)
          .map(([id, status]) => `.map-badge[data-badge='${id}']{--badge-status:var(--unit-${status})}`)
          .join('')}
        {/*
         * A lit, chosen or pointed-at building in its type's colour (Nour, 2026-11-23). The engine's
         * outline knows the building by its name only, so the name, in the
         * visitor's language, finds it.
         */}
        {entries
          .filter((entry) => entry.type)
          .map(
            (entry) =>
              `#root .mapview__hotspot:is([data-highlighted='true'], .is-selected, :hover, :focus-visible)[aria-label=${JSON.stringify(label(entry.nameKey))}]{--land:var(--unit-${entry.type!.id})}`,
          )
          .join('')}
      </style>
    </div>
  )
}
