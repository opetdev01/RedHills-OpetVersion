import { useCallback, useEffect, useRef, useState } from 'react'
import { TourDoor, prepareTour, tourOffered } from 'map-engine/tour'
import type { SelectedBuildingProps } from 'map-engine/core'
import placeholderPicture from '../../assets/units/placeholder.webp'
import placeholder1 from '../../assets/units/placeholder-1.webp'
import placeholder2 from '../../assets/units/placeholder-2.webp'
import placeholder3 from '../../assets/units/placeholder-3.webp'
import placeholder4 from '../../assets/units/placeholder-4.webp'
import { plansReady, savingData } from './plans-first.ts'
import { useLabel } from './words.ts'
import { FLAT_FIGURES, areaRange } from './flat-figures.ts'
import { BackCloses } from './back-closes.ts'
import { pictureAndTypeOnly, redHillsMapPresentation, waysInDimmed } from '@project/presentation.ts'
import { tourModelOf } from '@project/tour.ts'
import { sharedGalleries } from '@project/galleries.ts'
import { tour } from '../tour.ts'
import { UnitPage } from './UnitPage.tsx'
import { TourFloorPlan, afterTourCloses, coverTheSwitch, pickPlanFloor } from './TourFloorPlan.tsx'
import { nudgeTo } from './choose-nudge.ts'
import './UnitCard.css'

/**
 * PLACEHOLDER pictures for the unit's page (Nour, 2026-11-24): pieces of the masterplan
 * renders, for a building with no pictures of its own.
 */
const PLACEHOLDER_PICTURES = [placeholderPicture, placeholder1, placeholder2, placeholder3, placeholder4]

/*
 * Each building's own pictures (the user, 2026-12-20), taken by
 * scripts/take-building-gallery.mjs into assets/units/<the map's own id>/, the card's first,
 * with a smaller copy of each for a phone in its phone/ folder. The hotel's
 * (Building 11) is assets/units/hotel/ (the user, 2026-12-02), by its type. A
 * building with none of its own keeps the placeholders.
 */
const PICTURES: Record<string, string[]> = {}
for (const [file, url] of Object.entries(
  import.meta.glob<string>(['../../assets/units/*/*.webp', '../../assets/units/*/phone/*.webp'], {
    eager: true,
    query: '?url',
    import: 'default',
  }),
).sort(([a], [b]) => a.localeCompare(b))) {
  const whose = file.split('/units/')[1]!.split('/').slice(0, -1).join('/')
  ;(PICTURES[whose] ??= []).push(url)
}

const PHONE = window.matchMedia('(max-width: 40rem)')

/** The pictures of a building or a type, a phone's own smaller ones on a phone. */
const picturesOf = (whose: string | undefined): readonly string[] | undefined =>
  whose === undefined ? undefined : ((PHONE.matches ? PICTURES[`${whose}/phone`] : undefined) ?? PICTURES[whose])

/**
 * A building's pictures: its own first, the card's (the user, 2026-12-20), then the
 * gallery it shares with its neighbours in place of the rest of its own (2026-12-21,
 * project/galleries.ts). A building with no shared gallery keeps all its own.
 */
const buildingPictures = (id: string): readonly string[] | undefined => {
  const own = picturesOf(id)
  const shared = picturesOf((sharedGalleries as Readonly<Record<string, string>>)[id])
  if (!shared) return own
  return own?.[0] === undefined ? shared : [own[0], ...shared]
}

/** The client's kinds of flat ("Studio", "1 BR"…), in the order the floor plans name them, each with its word. */
const KIND_KEYS: Readonly<Record<string, string>> = redHillsMapPresentation.floorPlans?.wordKeys ?? {}

/** Where the tour's files are, loaded only when a tour is opened. */
/** How long a tapped dimmed button shows its note. */
const TIP_MS = 2200

const tourFiles = () => import('../tour-files.ts').then((file) => file.tourFile)

/**
 * The unit card (2026-11-19), in the engine's `Selection` slot: opened by
 * choosing a building on the masterplan. As Nour's picture (2026-11-23): the
 * building's picture across the top, the close cross on it; the name; the
 * code, area and type in three columns; then the three ways in. What is for sale is
 * shown nowhere, on the card or its page (the client, 2026-12-14).
 * Bottom right on a wide screen, along the bottom on a phone.
 *
 * Every figure comes from the building's record or the catalogue — the area
 * and the type as `npm run buildings` wrote them — and a row with nothing to
 * show is left out rather than shown empty. The figures are placeholders for
 * now (`project/placeholder-units.ts`).
 */
/** How many flats of each kind, in the floor plans' order of kinds, the rest after; a flat with no kind is left out. */
function kindCounts(homes: readonly { readonly type?: string | undefined }[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const { type } of homes) if (type !== undefined) counts.set(type, (counts.get(type) ?? 0) + 1)
  const order = Object.keys(KIND_KEYS)
  const rank = (kind: string) => (order.includes(kind) ? order.indexOf(kind) : order.length)
  return [...counts].sort(([a], [b]) => rank(a) - rank(b))
}

export function UnitCard({ id, name, building, type, onDismiss, onPlans, onSpin }: SelectedBuildingProps) {
  const label = useLabel()
  const [touring, setTouring] = useState(false)
  const closeTour = useCallback(() => setTouring(false), [])
  // The unit's own page, opened by Discover it (Nour, 2026-11-23).
  const [discovering, setDiscovering] = useState(false)
  const closePage = useCallback(() => setDiscovering(false), [])
  const card = useRef<HTMLElement>(null)
  // On a phone the card is a sheet from the bottom, short until its handle is pressed (Nour, 2026-11-29, direction A).
  const [full, setFull] = useState(false)
  /* The tour is keyed by model: a building's own where project/tour.ts names one, else its unit type's. */
  // Some buildings show only their picture and type, with no way in (project/presentation.ts).
  const bare = pictureAndTypeOnly.includes(id)
  // Some show their ways in dimmed, there but not pressable (project/presentation.ts).
  const dimmed = waysInDimmed.includes(id)
  // The model a building shows: its own where project/tour.ts names one, else its unit type's.
  const model = tourModelOf[id] ?? type?.id
  const tourKey = !bare && !dimmed && model && tourOffered(tour, model) ? model : undefined
  // The card's tour made ready while it shows, as the tour's `preload` says (project/tour.ts).
  // After the building's floor plans, which the model held back (src/ui/plans-first.ts), and not at all if the card has closed by then.
  useEffect(() => {
    if (!tourKey || savingData()) return undefined
    let here = true
    void plansReady(id).then(() => {
      if (here) prepareTour(tour, 'card', tourFiles, tourKey)
    })
    return () => {
      here = false
    }
  }, [id, tourKey])
  // The building chosen: a very slight zoom about it (src/ui/choose-nudge.ts).
  useEffect(() => {
    nudgeTo(id)
  }, [id])
  if (!label) return null
  const openTour = () => setTouring(true)
  /*
   * A dimmed way in (project/presentation.ts, waysInDimmed): marked unavailable rather
   * than disabled, so a pointer over it still shows "No data available" (UnitCard.css),
   * and a press does nothing.
   */
  /*
   * A tap has no pointer resting on the button, so a touch screen never showed the note and
   * the press seemed to do nothing (2026-12-03, a phone sideways and an iPad): pressed, the
   * note shows for a moment (UnitCard.css, data-rh-tip-shown). It still opens nothing.
   */
  const showTip = (event: { currentTarget: HTMLElement }) => {
    const button = event.currentTarget
    button.setAttribute('data-rh-tip-shown', '')
    window.clearTimeout(Number(button.dataset['rhTipTimer']))
    button.dataset['rhTipTimer'] = String(window.setTimeout(() => button.removeAttribute('data-rh-tip-shown'), TIP_MS))
  }
  const dim = (press: () => void) =>
    dimmed ? { 'aria-disabled': true, 'data-rh-tip': label('unit.card.no-data'), onClick: showTip } : { onClick: press }

  const pictures = buildingPictures(id) ?? picturesOf(type?.id) ?? PLACEHOLDER_PICTURES
  const area = building.areas?.buaAchieved
  const locale = document.documentElement.lang || undefined

  /*
   * A building whose floor plans were delivered shows its flats (the user,
   * 2026-11-25): how many, and the smallest to the largest, counted from the
   * plans (src/ui/flat-figures.ts) in place of the placeholder area.
   */
  const flats = bare ? undefined : FLAT_FIGURES[id]
  const rows: [string, string][] = []
  /* No unit code on the card (the user, 2026-11-26). */
  if (flats) {
    rows.push([label('unit.card.flats'), flats.flats.toLocaleString(locale)])
    rows.push([label('unit.card.area'), `${areaRange(flats, locale)} ${label('unit.card.area-unit')}`])
  } else if (area !== undefined && !bare) {
    rows.push([label('unit.card.area'), `${area.toLocaleString(locale)} ${label('unit.card.area-unit')}`])
  }
  /*
   * Its kinds of flat and how many of each (the user, 2026-11-26), from its floor
   * plans, in place of its type: "Studio 16, 1 bedroom 8…". A building with no
   * plans keeps its type.
   */
  const kinds = flats ? kindCounts(flats.homes).map(([kind, count]) => ({ word: KIND_KEYS[kind] ? label(KIND_KEYS[kind]) : kind, count: count.toLocaleString(locale) })) : []
  if (kinds.length === 0 && type) rows.push([label('unit.card.type'), label(type.nameKey)])
  /* Each figure and each kind kept whole (no-break spaces): the popup's line breaks only between them. */
  const whole = (words: string) => words.replace(/ /g, ' ')
  const pageRows: [string, string][] = [
    ...rows.map(([term, value]): [string, string] => [term, whole(value)]),
    ...(kinds.length > 0 ? [[label('unit.card.types'), kinds.map((k) => whole(`${k.word} ${k.count}`)).join(' · ')] as [string, string]] : []),
  ]

  return (
    <section ref={card} className="unit-card" aria-label={name} data-map-cover="" data-discovering={discovering || undefined} data-rh-full={full || bare ? 'true' : 'false'}>
      {/* Back closes the card, then its page or tour over it, before it leaves the masterplan (src/ui/back-closes.ts). */}
      <BackCloses onClose={onDismiss} />
      {discovering ? <BackCloses onClose={closePage} /> : null}
      {/* The tour's own back is the engine's since its tour-history (2026-12-20): a second entry here made one close go back twice, taking the card with it. */}
      {bare ? null : (
      <button
        type="button"
        className="unit-card__handle"
        aria-expanded={full}
        aria-label={label(full ? 'unit.card.less' : 'unit.card.more')}
        onClick={() => setFull((was) => !was)}
      />
      )}
      {/*
       * The building's picture (Nour, 2026-11-23): the first of its own.
       */}
      <img className="unit-card__picture" src={pictures[0]} alt="" />
      <header className="unit-card__head">
        <div className="unit-card__words">
          <div className="unit-card__title">
            <h2 className="unit-card__name" role="status" aria-live="polite">
              {name}
            </h2>
          </div>
          {rows.length > 0 ? (
            <dl className="unit-card__rows">
              {rows.map(([term, value]) => (
                /* The type's row wears a dot in the type's colour (Nour, 2026-11-25). */
                <div
                  className="unit-card__row"
                  key={term}
                  data-type={type && term === label('unit.card.type') ? type.id : undefined}
                >
                  <dt>{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              {kinds.length > 0 ? (
                <div className="unit-card__row unit-card__row--kinds">
                  <dt>{label('unit.card.types')}</dt>
                  <dd>
                    {kinds.map((kind) => (
                      <span className="unit-card__kind" key={kind.word}>
                        {kind.word} <b>{kind.count}</b>
                      </span>
                    ))}
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
        <button type="button" className="unit-card__close" aria-label={label('unit.card.close')} onClick={onDismiss}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 7l10 10M17 7 7 17" />
          </svg>
        </button>
      </header>
      {/*
       * The three ways into the unit (2026-11-23): its own page (Discover it,
       * src/ui/UnitPage.tsx), its floor plans, and its type's virtual tour — the engine's 3D tour of
       * the type's model (project/tour.ts), else the engine's spin. Shown before every building has
       * its content, so the design can be reviewed (the user's choice); a
       * button with nothing behind it yet does nothing.
       */}
      {bare ? null : (
      <div className="unit-card__actions">
        <button type="button" className="unit-card__action unit-card__action--primary" {...dim(() => setDiscovering(true))}>
          {label('unit.card.discover')}
        </button>
        <button type="button" className="unit-card__action" {...dim(() => onPlans?.())}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19.5 9.5A8 8 0 0 0 5.3 7.2M4.5 14.5a8 8 0 0 0 14.2 2.3" />
            <path d="M5 3.5v4h4M19 20.5v-4h-4" />
          </svg>
          <span className="unit-card__action-words">{label('unit.card.floors')}</span>
        </button>
        {/* data-way: the top bar's trail opens the tour through it, from the floor plans (src/ui/plans-floor.ts). */}
        <button type="button" className="unit-card__action" data-way="tour" {...dim(() => (tourKey ? openTour() : onSpin?.()))}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z" />
            <path d="M10 8.8v6.4l5.2-3.2z" />
          </svg>
          <span className="unit-card__action-words">{label('unit.card.tour')}</span>
        </button>
      </div>
      )}
      {discovering ? (
        <UnitPage
          name={name}
          rows={pageRows}
          pictures={pictures}
          label={label}
          onClose={closePage}
          /* The plans and the tour open over the map, so the popup steps aside first (2026-11-24). */
          onPlans={() => {
            setDiscovering(false)
            onPlans?.()
          }}
          onTour={() => {
            setDiscovering(false)
            if (tourKey) openTour()
            else onSpin?.()
          }}
          from={card.current}
        />
      ) : null}
      {touring && tourKey ? <TourDoor tour={tour} building={tourKey} title={name} files={tourFiles} onClose={closeTour} /> : null}
      {/* A floor clicked in the tour opens this building's plan at that floor at once, for a building with plans (src/ui/TourFloorPlan.tsx). */}
      {touring && tourKey && onPlans ? (
        <TourFloorPlan
          floorName={(floor) => label((tour.buildings[tourKey]?.floorKeys ?? tour.floorKeys)[floor] ?? '')}
          onOpen={(floorName) => {
            // The tour closes first and the plans open once the history is still (src/ui/TourFloorPlan.tsx, "The order matters").
            const uncover = coverTheSwitch()
            closeTour()
            afterTourCloses(() => {
              // Opened from the plans, they are still open under the tour (src/ui/plans-tour-button.ts): only their floor changes.
              if (!document.querySelector('.floor-plans')) onPlans()
              pickPlanFloor(floorName, uncover)
            })
          }}
        />
      ) : null}
    </section>
  )
}
