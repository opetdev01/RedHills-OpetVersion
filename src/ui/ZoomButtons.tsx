import { useSyncExternalStore, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import type { UiKit } from 'map-engine/core'
import { readSlot, subscribeSlots } from './chrome-slots.ts'
import { useZoomSteps } from './zoom-steps.ts'
import './ZoomButtons.css'

/** What the engine hands the slot; the type is reached through the kit it belongs to. */
type ZoomProps = ComponentProps<UiKit['Zoom']>

/**
 * Zoom in and out, in the engine's `Zoom` slot (2026-10-06).
 *
 * Drawn into the map-controls group (`MapCorner.tsx`), which leaves a place
 * after its full-screen button; the three are one glass capsule with one set of
 * margins (redesign of 2026-10-26). The glyphs are monoline plus and minus
 * drawn here, at the stroke weight of every other icon on the map.
 *
 * The engine renders this slot only on the view that zooms, so on Region the
 * group holds the full-screen button alone. At a limit a button is off —
 * `disabled`, so a screen reader says so — rather than gone.
 */
export function ZoomButtons(props: ZoomProps) {
  const place = useSyncExternalStore(subscribeSlots, readSlot('corner-zoom'), () => undefined)
  // On the region and the masterplan, + and − step through three stops (`zoom-steps.ts`); elsewhere they are the engine's.
  const steps = useZoomSteps()
  const { label } = props
  const onZoomIn = steps?.zoomIn ?? props.onZoomIn
  const onZoomOut = steps?.zoomOut ?? props.onZoomOut
  const canZoomIn = steps?.canZoomIn ?? props.canZoomIn
  const canZoomOut = steps?.canZoomOut ?? props.canZoomOut

  // An altitude that does not zoom (the masterplan) shows no + and −.
  if (!place || steps?.fixed) return null

  return createPortal(
    <>
      <button
        type="button"
        className="corner-column__button"
        aria-label={label('map.zoom.out')}
        disabled={!canZoomOut}
        onClick={onZoomOut}
      >
        <svg className="corner-column__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 12h12" />
        </svg>
      </button>
      <button
        type="button"
        className="corner-column__button"
        aria-label={label('map.zoom.in')}
        disabled={!canZoomIn}
        onClick={onZoomIn}
      >
        <svg className="corner-column__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 6v12M6 12h12" />
        </svg>
      </button>
    </>,
    place,
  )
}
