import { useEffect, useId, useMemo, useState } from 'react'
import type { BuildingIndexProps } from 'map-engine/core'
import { PLACEHOLDER_UNITS, UNIT_STATUSES, UNIT_TYPES, type UnitStatus, type UnitType } from '@project/placeholder-units.ts'
import { useAltitude } from './zoom-steps.ts'
import './UnitFilters.css'

/**
 * The unit filters and the status badges (2026-11-19), in the engine's
 * `Index` slot — the one handed the buildings, the highlight and the badges.
 * A first design, to be reworked by Noura.
 *
 * On the masterplan only: a "Filter units" capsule under the ladder opens a
 * panel of two rows of choices, unit type and availability. Choices in one row
 * widen the set (Type A or Type B); the two rows narrow it (Type A and
 * available). The matching units are lit with the engine's highlight, which
 * also brings them into view, and the rest recede. Nothing chosen, nothing lit.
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
  const [open, setOpen] = useState(false)
  const [types, setTypes] = useState<ReadonlySet<UnitType>>(new Set())
  const [statuses, setStatuses] = useState<ReadonlySet<UnitStatus>>(new Set())
  const panelId = useId()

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

  const filtering = types.size > 0 || statuses.size > 0
  const matches = useMemo(
    () =>
      entries
        .filter((entry) => {
          const type = entry.type?.id as UnitType | undefined
          const status = PLACEHOLDER_UNITS[entry.id]?.status
          return (types.size === 0 || (type && types.has(type))) && (statuses.size === 0 || (status && statuses.has(status)))
        })
        .map((entry) => entry.id),
    [entries, types, statuses],
  )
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

  if (!showing) return null

  const chosen = types.size + statuses.size

  return (
    <div className="unit-filters" data-map-cover="">
      <button
        type="button"
        className="unit-filters__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((was) => !was)}
      >
        <svg className="unit-filters__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M7 12h10M10 17h4" />
        </svg>
        {label('unit.filters.open')}
        {chosen > 0 ? <span className="unit-filters__count">{chosen.toLocaleString(document.documentElement.lang || undefined)}</span> : null}
      </button>

      {open ? (
        <section id={panelId} className="unit-filters__panel" aria-label={label('unit.filters.title')}>
          <fieldset className="unit-filters__group">
            <legend>{label('unit.filters.type')}</legend>
            {UNIT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                className="unit-filters__chip"
                aria-pressed={types.has(type)}
                onClick={() => setTypes((was) => toggle(was, type))}
              >
                {label(`unit.type.${type}`)}
              </button>
            ))}
          </fieldset>
          <fieldset className="unit-filters__group">
            <legend>{label('unit.filters.availability')}</legend>
            {UNIT_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                className="unit-filters__chip"
                data-status={status}
                aria-pressed={statuses.has(status)}
                onClick={() => setStatuses((was) => toggle(was, status))}
              >
                {label(`unit.status.${status}`)}
              </button>
            ))}
          </fieldset>
          <div className="unit-filters__foot">
            <span className="unit-filters__none" role="status" aria-live="polite">
              {filtering && matches.length === 0 ? label('unit.filters.none') : ''}
            </span>
            <button
              type="button"
              className="unit-filters__clear"
              disabled={!filtering}
              onClick={() => {
                setTypes(new Set())
                setStatuses(new Set())
              }}
            >
              {label('unit.filters.clear')}
            </button>
          </div>
        </section>
      ) : null}

      {/* The badges are drawn by the engine with only the building's id on them; this colours each by its status. */}
      <style>
        {entries
          .map((entry) => [entry.id, PLACEHOLDER_UNITS[entry.id]?.status] as const)
          .filter(([, status]) => status)
          .map(([id, status]) => `.map-badge[data-badge='${id}']{--badge-status:var(--unit-${status})}`)
          .join('')}
      </style>
    </div>
  )
}
