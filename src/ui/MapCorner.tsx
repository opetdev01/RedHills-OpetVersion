import { useEffect, useState } from 'react'
import { publishSlot } from './chrome-slots.ts'
import './MapCorner.css'

/**
 * The column of round buttons at the bottom right (`zoom.svg`, 2026-10-06):
 * full screen, then zoom in and zoom out.
 *
 * The first is the browser's full screen (Karim, 2026-10-06), which needs
 * nothing of the engine. The zoom pair is the engine's `Zoom` slot
 * (2026-10-06), drawn into this column below it.
 *
 * A browser that cannot put a page in full screen (an iPhone's Safari among
 * them) gets no button rather than one that does nothing: a control is absent
 * or operable.
 */

export const canFullscreen = () => typeof document !== 'undefined' && document.fullscreenEnabled === true

export function useFullscreen(): boolean {
  const [on, setOn] = useState(() => typeof document !== 'undefined' && document.fullscreenElement !== null)
  useEffect(() => {
    const changed = () => setOn(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', changed)

    return () => document.removeEventListener('fullscreenchange', changed)
  }, [])

  return on
}

/*
 * Monoline glyphs drawn here since the redesign of 2026-10-26, at the weight of
 * every other icon on the map — and two of them, so leaving full screen looks
 * different from entering it, which the delivered single glyph could not say.
 */
export function FullscreenGlyph({ on, className = 'corner-column__glyph' }: { on: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
    </svg>
  )
}

const zoomPlace = publishSlot('corner-zoom')

export interface MapCornerProps {
  label: (key: string) => string
}

export function MapCorner({ label }: MapCornerProps) {
  const on = useFullscreen()

  /*
   * The column is drawn even where there is no full screen to offer, because
   * the zoom pair sits in it too: the engine's `Zoom` slot draws into the
   * place below (`ZoomButtons.tsx`, through `chrome-slots.ts`). Empty, it
   * shows nothing.
   */
  return (
    <div className="corner-column" data-map-cover="">
      {canFullscreen() ? (
        <button
          type="button"
          className="corner-column__button"
          aria-label={label(on ? 'view.fullscreen.exit' : 'view.fullscreen.enter')}
          aria-pressed={on}
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
            else void document.documentElement.requestFullscreen().catch(() => undefined)
          }}
        >
          <FullscreenGlyph on={on} />
        </button>
      ) : null}
      <div className="corner-column__zoom" ref={zoomPlace} />
    </div>
  )
}
