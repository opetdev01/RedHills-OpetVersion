import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { redHillsMapPresentation } from '@project/presentation.ts'
import { factsOf, letGo, useKeptFlats, type FlatRef } from './flat-store.ts'
import { useHomesNow } from './sales-now.ts'
import { usePlansFloor } from './plans-floor.ts'
import './FlatLists.css'

/**
 * Favourites and Compare in the project's look (Nour, 2026-11-26, design A): two
 * capsules at the top, beside the language button on the masterplan and beside the
 * close over the floor plans, each opening a white card under it. Favourites, a row
 * per flat: its kind's dot, its code, its building and floor, and two round buttons,
 * show on plan and let go. Compare, a small card per flat with the flat card's rows.
 *
 * The lists are the engine's (src/ui/flat-store.ts). Over the plans the engine holds
 * them, so showing and letting go go through its own list, out of sight; on the
 * masterplan this lets go itself, and shows a flat by opening its building, its
 * floor and the flat, as the visitor would. Every word is the catalogue's.
 */
type Label = (key: string) => string
type List = 'favourites' | 'compared'

const KIND_ORDER = Object.keys(redHillsMapPresentation.floorPlans.wordKeys)
const KIND_WORDS = redHillsMapPresentation.floorPlans.wordKeys as Readonly<Record<string, string>>

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()))
const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms))

/** Wait for `find` to find something, a little at a time, and give up after a while. */
async function until<T>(find: () => T | null | undefined, ms = 3000): Promise<T | undefined> {
  for (let spent = 0; spent < ms; spent += 100) {
    const found = find()
    if (found) return found
    await wait(100)
  }
  return undefined
}

/*
 * Over the plans: the engine's own list, opened out of sight, its button for this
 * flat pressed (Show on plan, or Remove), and closed again.
 */
async function throughEngine(list: List, action: 'show' | 'remove', code: string) {
  const plans = document.querySelector<HTMLElement>('.floor-plans')
  const opener = plans?.querySelector<HTMLButtonElement>(`.plan-tools > button:nth-of-type(${list === 'favourites' ? 2 : 4})`)
  if (!plans || !opener || opener.disabled) return
  plans.dataset['rhQuiet'] = ''
  try {
    opener.click()
    let panel: HTMLElement | null = null
    for (let i = 0; i < 10 && !panel; i++) {
      await frame()
      panel = plans.querySelector('.plan-tools__panel')
    }
    if (!panel) return
    let buttons: HTMLButtonElement[] = []
    if (list === 'favourites') {
      const row = [...panel.querySelectorAll('li')].find((each) => each.textContent?.trim().startsWith(code))
      buttons = [...(row?.querySelectorAll('button') ?? [])]
    } else {
      const rows = [...panel.querySelectorAll('tr')]
      const at = [...(rows[0]?.querySelectorAll('td') ?? [])].findIndex((cell) => cell.textContent?.trim() === code)
      if (at >= 0) buttons = [...(rows.at(-1)?.querySelectorAll('td')[at]?.querySelectorAll('button') ?? [])]
    }
    ;(action === 'show' ? buttons[0] : buttons.at(-1))?.click()
    await frame()
    plans.querySelector<HTMLButtonElement>('.plan-tools__panel .plan-tools__panel-head button')?.click()
    await frame()
  } finally {
    delete plans.dataset['rhQuiet']
  }
}

/* On the masterplan: the building pressed, its floor plans opened at the flat's floor, the flat pressed. */
async function openOnPlan(ref: FlatRef, label: Label) {
  const name = label(`building.${ref.building}.name`)
  const building = document.querySelector<SVGElement>(`.mapview__hotspot[aria-label="${CSS.escape(name)}"]`)
  if (!building) return
  building.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  const floorsWord = label('unit.card.floors')
  const door = await until(() =>
    [...document.querySelectorAll<HTMLButtonElement>('.unit-card button')].find((each) => each.textContent?.includes(floorsWord)),
  )
  door?.click()
  if (!(await until(() => document.querySelector('.floor-plans .scene-floor-plan__flat')))) return
  const floor = document.querySelectorAll<HTMLButtonElement>('.floor-plans__floor')[ref.floor]
  if (floor && floor.getAttribute('aria-pressed') !== 'true') {
    floor.click()
    await wait(400)
  }
  const flat = await until(() => document.querySelector<SVGElement>(`.floor-plans .scene-floor-plan__flat[data-flat="${ref.flat}"]`))
  flat?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

/** Where the capsules stand: left of the close over the plans, else left of the language button. */
function usePlace(plansOpen: boolean, showing: boolean) {
  const [place, setPlace] = useState<{ top: number; end: number; height: number; below: number } | undefined>()
  useLayoutEffect(() => {
    if (!showing) return
    const measure = () => {
      const anchor = document.querySelector<HTMLElement>(plansOpen ? '.floor-plans__close' : '.language-switch')
      const r = anchor?.getBoundingClientRect()
      if (!r || r.width === 0) return
      const rtl = getComputedStyle(document.documentElement).direction === 'rtl'
      setPlace({ top: r.top, end: rtl ? r.right : innerWidth - r.left, height: r.height, below: r.bottom })
    }
    measure()
    const late = window.setTimeout(measure, 400)
    addEventListener('resize', measure)
    return () => {
      window.clearTimeout(late)
      removeEventListener('resize', measure)
    }
  }, [plansOpen, showing])
  return place
}

export function FlatLists({ label, masterplan }: { label: Label; masterplan: boolean }) {
  const { favourites, compared } = useKeptFlats()
  // Drawn again when the sales data changes: each flat's status is read from it (src/ui/sales-now.ts).
  useHomesNow()
  const screen = usePlansFloor().open
  const plansOpen = screen === 'plans'
  const showing = screen !== 'tour' && (plansOpen || masterplan)
  const place = usePlace(plansOpen, showing)
  const [open, setOpen] = useState<List | undefined>()

  // Escape closes a card; a card closes as the page beneath it changes.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(undefined)
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open])
  useEffect(() => setOpen(undefined), [plansOpen, masterplan])
  // A press outside the card and its capsules closes it (Nour, 2026-11-29).
  useEffect(() => {
    if (!open) return
    const onPress = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest?.('.flat-lists')) setOpen(undefined)
    }
    document.addEventListener('pointerdown', onPress, true)
    return () => document.removeEventListener('pointerdown', onPress, true)
  }, [open])
  useEffect(() => {
    if (open === 'compared' && compared.length === 0) setOpen(undefined)
  }, [open, compared.length])

  if (!showing || !place) return null

  const areas = compared.map((ref) => factsOf(ref)?.area).filter((area): area is number => area !== undefined)
  const mostArea = areas.length > 1 && Math.max(...areas) !== Math.min(...areas) ? Math.max(...areas) : undefined

  const word = (key: string) => {
    const words = label(key)
    return words === key ? '' : words
  }
  const show = (list: List, ref: FlatRef, code: string) => {
    setOpen(undefined)
    if (plansOpen) void throughEngine(list, 'show', code)
    else void openOnPlan(ref, label)
  }
  const remove = (list: List, ref: FlatRef, code: string) => {
    if (plansOpen) void throughEngine(list, 'remove', code)
    else letGo(list, ref)
  }
  const kind = (type: string | undefined) => (type ? KIND_ORDER.indexOf(type) : -1)
  const kindWords = (type: string | undefined) => (type && KIND_WORDS[type] ? word(KIND_WORDS[type]) : '')
  const areaWords = (area: number | undefined) => (area === undefined ? '' : `${area.toLocaleString(document.documentElement.lang || undefined)} ${word('unit.card.area-unit')}`)

  const style = { '--fl-top': `${place.top}px`, '--fl-end': `${place.end}px`, '--fl-h': `${place.height}px`, '--fl-below': `${place.below}px` } as CSSProperties
  const titles = { favourites: word('plans.tools.favourites'), compared: word('plans.tools.compare-title') }

  return createPortal(
    <div className="flat-lists" style={style} data-over={plansOpen ? 'plans' : 'map'}>
      <div className="flat-lists__bar">
        {(['favourites', 'compared'] as const).map((list) => {
          const count = (list === 'favourites' ? favourites : compared).length
          return (
            <button
              key={list}
              type="button"
              className="flat-lists__open"
              data-list={list}
              aria-expanded={open === list}
              aria-label={`${titles[list]} (${count})`}
              disabled={list === 'compared' && count === 0}
              onClick={() => setOpen((was) => (was === list ? undefined : list))}
            >
              <span className="flat-lists__words">{titles[list]}</span>
              {count > 0 ? <span className="flat-lists__count">{count}</span> : null}
            </button>
          )
        })}
      </div>

      {open ? (
        <section className="flat-lists__card" role="dialog" aria-label={titles[open]} data-list={open}>
          <header className="flat-lists__head">
            <h2 className="flat-lists__title">{titles[open]}</h2>
            <button type="button" className="flat-lists__close" aria-label={word('unit.card.close')} onClick={() => setOpen(undefined)} />
          </header>

          {open === 'favourites' ? (
            favourites.length === 0 ? (
              <p className="flat-lists__empty">{word('plans.tools.no-favourites')}</p>
            ) : (
              <ul className="flat-lists__rows">
                {favourites.map((ref) => {
                  const facts = factsOf(ref)
                  if (!facts) return null
                  return (
                    <li key={`${ref.building}/${ref.floor}/${ref.flat}`} className="flat-lists__row">
                      <span className="flat-lists__dot" data-rh-kind={kind(facts.type)} aria-hidden="true" />
                      <span className="flat-lists__what">
                        <strong className="flat-lists__code">{facts.code}</strong>
                        <span className="flat-lists__where">
                          {[word(`building.${ref.building}.name`), word(facts.floorKey), kindWords(facts.type)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <button type="button" className="flat-lists__round" data-do="show" aria-label={word('plans.tools.show')} title={word('plans.tools.show')} onClick={() => show('favourites', ref, facts.code)} />
                      <button type="button" className="flat-lists__round" data-do="unlove" aria-label={word('plans.tools.remove')} title={word('plans.tools.remove')} onClick={() => remove('favourites', ref, facts.code)} />
                    </li>
                  )
                })}
              </ul>
            )
          ) : (
            <div className="flat-lists__columns">
              {compared.map((ref) => {
                const facts = factsOf(ref)
                if (!facts) return null
                // The largest of the flats compared, its size in green (Nour, 2026-11-29); none when they are all one size.
                const largest = facts.area !== undefined && facts.area === mostArea
                const rows: [string, string, boolean?][] = [
                  [word('plans.row.building'), word(`building.${ref.building}.name`)],
                  [word('plans.row.floor'), word(facts.floorKey)],
                  [word('plans.row.type'), kindWords(facts.type)],
                  [word('plans.row.area'), areaWords(facts.area), largest],
                  [word('plans.row.view'), facts.view ?? ''],
                  // Available in green too (Nour, 2026-11-29): the flat that can still be had.
                  [word('plans.row.status'), facts.status ? word(`unit.status.${facts.status}`) : '', facts.status === 'available'],
                ]
                return (
                  <article key={`${ref.building}/${ref.floor}/${ref.flat}`} className="flat-lists__flat">
                    <header className="flat-lists__flat-head">
                      <span className="flat-lists__dot" data-rh-kind={kind(facts.type)} aria-hidden="true" />
                      <strong className="flat-lists__code">{facts.code}</strong>
                    </header>
                    <dl className="flat-lists__facts">
                      {rows
                        .filter(([, value]) => value !== '')
                        .map(([term, value, best]) => (
                          <div key={term} className="flat-lists__fact">
                            <dt>{term}</dt>
                            <dd data-best={best ? '' : undefined}>{value}</dd>
                          </div>
                        ))}
                    </dl>
                    <footer className="flat-lists__flat-foot">
                      <button type="button" className="flat-lists__show" onClick={() => show('compared', ref, facts.code)}>
                        {word('plans.tools.show')}
                      </button>
                      <button type="button" className="flat-lists__round" data-do="uncompare" aria-label={word('plans.tools.remove')} title={word('plans.tools.remove')} onClick={() => remove('compared', ref, facts.code)} />
                    </footer>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      ) : null}
    </div>,
    document.body,
  )
}
