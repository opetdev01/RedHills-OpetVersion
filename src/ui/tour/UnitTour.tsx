import { useEffect, useRef, useState } from 'react'
import './UnitTour.css'

type Label = (key: string) => string

/**
 * The virtual tour of a unit type (2026-11-23): its splat over the map,
 * turned by dragging, closed by its button or Escape. Opened from the unit
 * card's Virtual tour button; every building of a type shows that type's model.
 */
export function UnitTour({ url, type, label, onClose }: { url: string; type: string; label: Label; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    const node = canvas.current
    if (!node) return
    const stop = new AbortController()
    let view: { dispose(): void } | undefined
    setState('loading')
    import('./splat-view.ts')
      .then(({ openSplat }) => openSplat(node, url, stop.signal))
      .then((opened) => {
        view = opened
        if (opened) setState('ready')
      })
      .catch(() => {
        if (!stop.signal.aborted) setState('failed')
      })
    return () => {
      stop.abort()
      view?.dispose()
    }
  }, [url])

  useEffect(() => {
    close.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="unit-tour" role="dialog" aria-modal="true" aria-label={`${label('unit.card.tour')}, ${type}`} data-map-cover="">
      <canvas ref={canvas} className="unit-tour__canvas" />
      <header className="unit-tour__head">
        <h2 className="unit-tour__title">
          <span>{label('unit.card.tour')}</span>
          <span className="unit-tour__type">{type}</span>
        </h2>
        <button ref={close} type="button" className="unit-tour__close" aria-label={label('unit.tour.close')} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 7l10 10M17 7 7 17" />
          </svg>
        </button>
      </header>
      {state !== 'ready' ? (
        <p className="unit-tour__state" role="status" aria-live="polite">
          {label(state === 'failed' ? 'unit.tour.failed' : 'unit.tour.loading')}
        </p>
      ) : (
        <p className="unit-tour__hint">{label('unit.tour.hint')}</p>
      )}
    </div>
  )
}
