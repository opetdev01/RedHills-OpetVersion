import { useEffect } from 'react'
import type { AltitudeLadderProps } from 'map-engine/core'
import { publishLabel } from './words.ts'
import { publishAltitude } from './zoom-steps.ts'
import './Breadcrumb.css'

/**
 * The altitude ladder as the UI team drew it (ported from their Red Hills copy,
 * 2026-11-15): one capsule at the top left, a path of rungs — the first wearing
 * the project's name — with the one you are on raised.
 *
 * Only the path to where you are is shown: a rung you have not reached is not
 * on it. The West Gate parts of their breadcrumb (building, 360° and 3D steps,
 * the search slot) are left out until Red Hills has those pages.
 */

/** The project's name, which the first rung shows in place of its own label. */
const APP_NAME_KEY = 'app.shell.name'

function Chevron() {
  return (
    <svg className="breadcrumb__chevron" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  )
}

export function Ladder({ ladder, current, phase, label, onGoTo, title }: AltitudeLadderProps) {
  // The zoom steps (`zoom-steps.ts`) apply on some altitudes only, and this slot is the one told which is showing.
  useEffect(() => publishAltitude(current), [current])
  // The unit card is handed no catalogue (`words.ts`); this slot is, so it passes it on.
  useEffect(() => publishLabel(label), [label])

  if (ladder.length === 0) return null

  const reached = ladder.slice(0, ladder.findIndex((rung) => rung.id === current) + 1)

  return (
    <div className="breadcrumb-bar" data-map-cover="">
      <nav className="breadcrumb" aria-label={title} data-phase={phase}>
        <ol>
          {reached.map((rung, index) => {
            const isCurrent = rung.id === current

            return (
              <li key={rung.id}>
                {index > 0 ? <Chevron /> : null}
                <button
                  type="button"
                  className="breadcrumb__rung"
                  aria-current={isCurrent ? 'true' : undefined}
                  onClick={isCurrent ? undefined : () => onGoTo(rung.id)}
                >
                  {index === 0 ? label(APP_NAME_KEY) : label(rung.labelKey)}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
    </div>
  )
}
