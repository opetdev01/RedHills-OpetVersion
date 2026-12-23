import { useEffect, useState, type CSSProperties } from 'react'
import type { AltitudeLadderProps } from 'map-engine/core'
import logo from '../../assets/intro/intro-logo.webp'
import { publishLabel } from './words.ts'
import { publishAltitude } from './zoom-steps.ts'
import { publishGoTo } from './map-steer.ts'
import { closeBuilding, closePlans, usePlansFloor } from './plans-floor.ts'
import { FlatLists } from './FlatLists.tsx'
import './Breadcrumb.css'

/**
 * The altitude ladder, top left, as Nour's picture (2026-11-23): the Red
 * Hills logo, in deep blue, which takes the visitor back to the start; a thin
 * line; then one white capsule holding every page side by side — Location
 * (the region) and Masterplan — the one you are on filled deep blue.
 * Since 2026-11-26 a trail: only the steps reached so far, down to the chosen
 * building and the floor on its plans (below).
 */

/** The project's name, which the logo carries for a screen reader. */
const APP_NAME_KEY = 'app.shell.name'
/** The first page's name in the bar. */
const FIRST_RUNG_KEY = 'ladder.rung.location'
/** The masterplan's rung, where Favourites and Compare stand beside the language button. */
const MASTERPLAN = 'masterplan'
/** The phone's edge tab, which opens and closes the trail (Nour, 2026-11-29, choice C). */
const MENU_OPEN_KEY = 'ladder.menu.open'
const MENU_CLOSE_KEY = 'ladder.menu.close'

/** One step of the trail: its words, and where pressing it goes back to. */
type Step = { key: string; words: string; go: () => void }

export function Ladder({ ladder, current, phase, label, onGoTo, title, building }: AltitudeLadderProps) {
  // The zoom steps (`zoom-steps.ts`) apply on some altitudes only, and this slot is the one told which is showing.
  useEffect(() => publishAltitude(current), [current])
  // The client's content dashboard opens the part of the map each section changes (src/ui/map-steer.ts).
  useEffect(() => publishGoTo(onGoTo), [onGoTo])
  // The unit card is handed no catalogue (`words.ts`); this slot is, so it passes it on.
  useEffect(() => publishLabel(label), [label])
  const plans = usePlansFloor()
  // On a phone the trail folds to a tab at the screen's edge (Breadcrumb.css); a wide screen never sees the tab.
  const [open, setOpen] = useState(false)
  // A new page folds it again.
  useEffect(() => setOpen(false), [current, plans.open])
  // On a phone a long trail slides inside its capsule: keep the step the visitor is on in view.
  useEffect(() => {
    document.querySelector('.breadcrumb [aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  })

  if (ladder.length === 0) return null

  /*
   * The trail (Nour, 2026-11-26): Red Hills (the logo), Location, Masterplan,
   * the chosen building, the floor shown on its plans. Each step appears only
   * once the visitor has reached it, and the last is where they are; an
   * earlier one takes them back to it, closing what was opened since.
   *
   * From the plans or the tour, the page they were opened from takes the
   * visitor back to it with the building still chosen; pressed again there, it
   * lets the building go. From the plans or the tour, the building takes the visitor
   * back to the masterplan with it chosen.
   */
  const reached = Math.max(0, ladder.findIndex((rung) => rung.id === current))
  const steps: Step[] = ladder.slice(0, reached + 1).map((rung, index) => ({
    key: rung.id,
    words: index === 0 ? label(FIRST_RUNG_KEY) : label(rung.labelKey),
    go: () => {
      const over = plans.open !== undefined
      closePlans(() => {
        if (rung.id === current && over) return
        closeBuilding()
        if (rung.id !== current) onGoTo(rung.id)
      })
    },
  }))
  if (building && reached === ladder.length - 1) {
    const name = label(`building.${building}.name`)
    // Back to the masterplan with the building still chosen, its card open (Nour, 2026-12-01: not its
    // 3D tour; the plans have their own button to the tour, src/ui/plans-tour-button.ts).
    const toBuilding = () => closePlans()
    if (name !== `building.${building}.name`) steps.push({ key: 'building', words: name, go: toBuilding })
  }
  // The floor on the plans only; in the 3D tour the trail ends on the building (Nour, 2026-11-26).
  if (plans.open === 'plans' && plans.floor && steps.at(-1)?.key === 'building') {
    steps.push({ key: 'floor', words: plans.floor, go: () => {} })
  }

  return (
    <>
    <div className="breadcrumb-bar" data-map-cover="" data-altitude={current} data-rh-open={open ? 'true' : 'false'}>
      {/* Home: the page as it opens, with the intro, in the language chosen. */}
      <a className="breadcrumb-bar__logo" href={`${location.pathname}${location.search}`} aria-label={label(APP_NAME_KEY)}>
        <img src={logo} alt="" />
        <span className="breadcrumb-bar__logo-ink" style={{ '--logo': `url("${logo}")` } as CSSProperties} aria-hidden="true" />
      </a>
      <span className="breadcrumb-bar__divider" aria-hidden="true" />
      <nav className="breadcrumb" aria-label={title} data-phase={phase}>
        <ol>
          {steps.map((step, index) => {
            const isCurrent = index === steps.length - 1

            return (
              <li key={step.key}>
                <button
                  type="button"
                  className="breadcrumb__rung"
                  data-step={step.key}
                  aria-current={isCurrent ? 'true' : undefined}
                  onClick={isCurrent ? undefined : () => {
                    setOpen(false)
                    step.go()
                  }}
                >
                  {step.words}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>
      <button
        type="button"
        className="breadcrumb-bar__toggle"
        aria-expanded={open}
        aria-label={label(open ? MENU_CLOSE_KEY : MENU_OPEN_KEY)}
        onClick={() => setOpen((was) => !was)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
      </button>
    </div>
      {/* Favourites and Compare, the project's, on the masterplan and over the plans (Nour, 2026-11-26). */}
      <FlatLists label={label} masterplan={current === MASTERPLAN} />
    </>
  )
}
