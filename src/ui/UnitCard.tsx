import type { SelectedBuildingProps } from 'map-engine/core'
import { PLACEHOLDER_UNITS } from '@project/placeholder-units.ts'
import { useLabel } from './words.ts'
import './UnitCard.css'

/**
 * The unit card (2026-11-19), in the engine's `Selection` slot: opened by
 * choosing a building on the masterplan. A first design, to be reworked by
 * Noura: the unit's name and status, then its code, area and type.
 *
 * Every figure comes from the building's record or the catalogue — the area
 * and the type as `npm run buildings` wrote them — and a row with nothing to
 * show is left out rather than shown empty. The figures are placeholders for
 * now (`project/placeholder-units.ts`).
 */
export function UnitCard({ id, name, building, type, onDismiss, onOrbit, onPlans, onSpin }: SelectedBuildingProps) {
  const label = useLabel()
  if (!label) return null

  const code = label(`building.${id}.code`)
  const area = building.areas?.buaAchieved
  const status = PLACEHOLDER_UNITS[id]?.status
  const locale = document.documentElement.lang || undefined

  const rows: [string, string][] = []
  if (code !== `building.${id}.code`) rows.push([label('unit.card.code'), code])
  if (area !== undefined) {
    rows.push([label('unit.card.area'), `${area.toLocaleString(locale)} ${label('unit.card.area-unit')}`])
  }
  if (type) rows.push([label('unit.card.type'), label(type.nameKey)])

  return (
    <section className="unit-card" aria-label={name} data-map-cover="">
      <header className="unit-card__head">
        <h2 className="unit-card__name" role="status" aria-live="polite">
          {name}
        </h2>
        {status ? (
          <span className="unit-card__status" data-status={status}>
            {label(`unit.status.${status}`)}
          </span>
        ) : null}
        <button type="button" className="unit-card__close" aria-label={label('unit.card.close')} onClick={onDismiss}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 7l10 10M17 7 7 17" />
          </svg>
        </button>
      </header>
      {rows.length > 0 ? (
        <dl className="unit-card__rows">
          {rows.map(([term, value]) => (
            <div className="unit-card__row" key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {/*
       * The three ways into the unit (2026-11-23): its 3D model, its floor
       * plans, its spin. Shown now, before any building has one, so the design
       * can be reviewed (the user's choice); a button does nothing until the
       * engine hands its way in. When the content arrives each opens it.
       */}
      <div className="unit-card__actions">
        <button type="button" className="unit-card__action unit-card__action--primary" onClick={() => onOrbit?.()}>
          {label('unit.card.discover')}
        </button>
        <button type="button" className="unit-card__action" onClick={() => onPlans?.()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19.5 9.5A8 8 0 0 0 5.3 7.2M4.5 14.5a8 8 0 0 0 14.2 2.3" />
            <path d="M5 3.5v4h4M19 20.5v-4h-4" />
          </svg>
          {label('unit.card.floors')}
        </button>
        <button type="button" className="unit-card__action" onClick={() => onSpin?.()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z" />
            <path d="M10 8.8v6.4l5.2-3.2z" />
          </svg>
          {label('unit.card.tour')}
        </button>
      </div>
    </section>
  )
}
