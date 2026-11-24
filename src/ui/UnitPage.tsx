import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ShimmerWave } from './ShimmerWave.tsx'
import './UnitPage.css'

/**
 * A unit's own page (Nour, 2026-11-23, layout C, "split"; 2026-11-24: a popup over the
 * masterplan, not the whole screen, closed by its cross): opened by the unit
 * card's Discover it. Half the screen its pictures, turned with arrows and
 * dots; the other half what is known of it — its name and status, then its
 * figures — and the ways further in (floors, the virtual tour). The cross,
 * a press on the dimmed map around it, or Escape closes it. On a phone the picture stands above the words.
 *
 * Every word comes through `label`; every figure is handed in by the card,
 * which leaves out what it does not have. The pictures are what the card hands
 * in: for now the one placeholder (`assets/units/placeholder.webp`) until the
 * renders of each unit type are delivered.
 *
 * It grows out of the unit card (Nour, 2026-11-24, after the "MorphingDialog"
 * she sent): opening, the popup starts where the card stands, the card's size
 * and corners, and springs out to its own place, its insides fading in as it
 * goes; closing, it shrinks back into the card. The card is handed in as
 * `from`; every place and size is measured from the two on the screen.
 */
export interface UnitPageProps {
  name: string
  status?: { key: string; words: string } | undefined
  rows: readonly (readonly [string, string])[]
  pictures: readonly string[]
  label: (key: string) => string
  onClose: () => void
  onPlans: () => void
  onTour: () => void
  /** The card it grows out of and shrinks back into. */
  from?: HTMLElement | null | undefined
}

export function UnitPage({ name, status, rows, pictures, label, onClose, onPlans, onTour, from }: UnitPageProps) {
  const [shown, setShown] = useState(0)
  const back = useRef<HTMLButtonElement>(null)
  const count = pictures.length
  const turn = (by: number) => setShown((was) => (was + by + count) % count)
  const dim = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const closing = useRef(false)

  /*
   * The morph between the card and the popup: the popup drawn at the card's
   * place and size, then at its own, its insides faded while it changes shape.
   * `back` plays it the other way. Nothing moves for those who ask for less motion.
   */
  const morph = useCallback(
    (back: boolean) => {
      const element = box.current
      const card = from
      if (!element || !card || !card.isConnected || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return Promise.resolve()
      }
      // A move already under way is stopped first, so the popup is measured at its own place and size.
      // Only the popup's own moves (the glow running round its edge, a CSS animation, keeps going).
      for (const running of element.getAnimations({ subtree: true })) if (!(running instanceof CSSAnimation)) running.cancel()
      const a = card.getBoundingClientRect()
      const b = element.getBoundingClientRect()
      if (!(a.width > 0 && b.width > 0)) return Promise.resolve()
      const cardShape = {
        transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`,
      }
      const ownShape = { transform: 'none' }
      const timing = back
        ? { duration: 420, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' as const }
        : { duration: 650, easing: 'cubic-bezier(0.32, 1.15, 0.45, 1)', fill: 'both' as const }
      const shape = element.animate(back ? [ownShape, cardShape] : [cardShape, ownShape], timing)
      for (const part of element.children) {
        part.animate(
          back ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }],
          back ? { duration: 160, fill: 'both' } : { duration: 300, delay: 130, fill: 'both' },
        )
      }
      // The map around it dims and blurs as the popup grows (its own opacity would take the popup with it).
      const clear = { backgroundColor: 'rgb(0 40 60 / 0%)', backdropFilter: 'blur(0px)' }
      const dimmed = { backgroundColor: 'rgb(0 40 60 / 28%)', backdropFilter: 'blur(10px)' }
      dim.current?.animate(back ? [dimmed, clear] : [clear, dimmed], {
        duration: back ? 420 : 350,
        fill: 'both',
      })
      return shape.finished.then(() => undefined)
    },
    [from],
  )

  // Opening: from the card, before the first frame is drawn.
  useLayoutEffect(() => {
    void morph(false)
  }, [morph])

  // Closing: back into the card, then gone.
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    void morph(true).then(onClose, onClose)
  }, [morph, onClose])

  useEffect(() => {
    back.current?.focus()
    // Escape closes the page first, before the map hears it and puts the unit away.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      close()
    }
    document.addEventListener('keydown', escape, true)
    return () => document.removeEventListener('keydown', escape, true)
  }, [close])

  // Drawn at the page's root, not inside the card: the card moves as it opens, and a page inside it would move with it.
  return createPortal(
    <div
      ref={dim}
      className="unit-page"
      data-map-cover=""
      onClick={(event) => {
        // A press on the dimmed map around the popup closes it.
        if (event.target === event.currentTarget) close()
      }}
    >
      <div ref={box} className="unit-page__box" role="dialog" aria-modal="true" aria-labelledby="unit-page-name">
      <button ref={back} type="button" className="unit-page__close" aria-label={label('unit.page.back')} onClick={close}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 7l10 10M17 7 7 17" />
        </svg>
      </button>
      <div className="unit-page__gallery">
        {pictures.map((picture, index) => (
          <img key={picture} className="unit-page__picture" src={picture} alt="" data-shown={index === shown} />
        ))}
        {count > 1 ? (
          <>
            <button type="button" className="unit-page__turn unit-page__turn--back" aria-label={label('unit.page.previous')} onClick={() => turn(-1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m14.5 6-6 6 6 6" />
              </svg>
            </button>
            <button type="button" className="unit-page__turn unit-page__turn--on" aria-label={label('unit.page.next')} onClick={() => turn(1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9.5 6 6 6-6 6" />
              </svg>
            </button>
            <div className="unit-page__dots">
              {pictures.map((picture, index) => (
                <button
                  key={picture}
                  type="button"
                  className="unit-page__dot"
                  aria-label={`${index + 1} / ${count}`}
                  aria-pressed={index === shown}
                  onClick={() => setShown(index)}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      <div className="unit-page__info">

        <header className="unit-page__head">
          <h2 className="unit-page__name" id="unit-page-name">
            {/* The name comes in with one wave as the page opens (Nour, 2026-11-24). */}
            <ShimmerWave text={name} mode="once" />
          </h2>
          {status ? (
            <span className="unit-card__status" data-status={status.key}>
              {status.words}
            </span>
          ) : null}
        </header>

        {rows.length > 0 ? (
          <section className="unit-page__section" aria-labelledby="unit-page-details">
            <h3 className="unit-page__section-name" id="unit-page-details">
              {label('unit.page.details')}
            </h3>
            <dl className="unit-page__rows">
              {rows.map(([term, value]) => (
                <div className="unit-page__row" key={term}>
                  <dt>{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        <div className="unit-page__actions">
          <button type="button" className="unit-card__action" onClick={onPlans}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19.5 9.5A8 8 0 0 0 5.3 7.2M4.5 14.5a8 8 0 0 0 14.2 2.3" />
              <path d="M5 3.5v4h4M19 20.5v-4h-4" />
            </svg>
            <span className="unit-card__action-words">{label('unit.card.floors')}</span>
          </button>
          <button type="button" className="unit-card__action" onClick={onTour}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z" />
              <path d="M10 8.8v6.4l5.2-3.2z" />
            </svg>
            <span className="unit-card__action-words">{label('unit.card.tour')}</span>
          </button>
        </div>
      </div>
      </div>
    </div>,
    document.getElementById('root') ?? document.body,
  )
}
