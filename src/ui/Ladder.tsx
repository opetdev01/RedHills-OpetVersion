import { useEffect, type CSSProperties } from 'react'
import type { AltitudeLadderProps } from 'map-engine/core'
import logo from '../../assets/intro/intro-logo.webp'
import { publishLabel } from './words.ts'
import { publishAltitude } from './zoom-steps.ts'
import './Breadcrumb.css'

/**
 * The altitude ladder, top left, as Nour's picture (2026-11-23): the Red
 * Hills logo, in deep blue, which takes the visitor back to the start; a thin
 * line; then one white capsule holding every page side by side — Location
 * (the region) and Masterplan — the one you are on filled deep blue. Every
 * page is always there, so the masterplan can be reached from the region too.
 */

/** The project's name, which the logo carries for a screen reader. */
const APP_NAME_KEY = 'app.shell.name'
/** The first page's name in the bar. */
const FIRST_RUNG_KEY = 'ladder.rung.location'

export function Ladder({ ladder, current, phase, label, onGoTo, title }: AltitudeLadderProps) {
  // The zoom steps (`zoom-steps.ts`) apply on some altitudes only, and this slot is the one told which is showing.
  useEffect(() => publishAltitude(current), [current])
  // The unit card is handed no catalogue (`words.ts`); this slot is, so it passes it on.
  useEffect(() => publishLabel(label), [label])

  if (ladder.length === 0) return null

  return (
    <div className="breadcrumb-bar" data-map-cover="" data-altitude={current}>
      {/* Home: the page as it opens, with the intro, in the language chosen. */}
      <a className="breadcrumb-bar__logo" href={`${location.pathname}${location.search}`} aria-label={label(APP_NAME_KEY)}>
        <img src={logo} alt="" />
        <span className="breadcrumb-bar__logo-ink" style={{ '--logo': `url("${logo}")` } as CSSProperties} aria-hidden="true" />
      </a>
      <span className="breadcrumb-bar__divider" aria-hidden="true" />
      <nav className="breadcrumb" aria-label={title} data-phase={phase}>
        <ol>
          {ladder.map((rung, index) => {
            const isCurrent = rung.id === current

            return (
              <li key={rung.id}>
                <button
                  type="button"
                  className="breadcrumb__rung"
                  aria-current={isCurrent ? 'true' : undefined}
                  onClick={isCurrent ? undefined : () => onGoTo(rung.id)}
                >
                  {index === 0 ? label(FIRST_RUNG_KEY) : label(rung.labelKey)}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
    </div>
  )
}
