import type { ViewToggleProps } from 'map-engine/core'
import { ViewToggle } from 'map-engine/core'
import { MapCorner } from './MapCorner.tsx'

/**
 * The view controls, and the corner column beside them: full screen, with the
 * zoom pair drawn into it where a view zooms (`ZoomButtons.tsx`).
 *
 * The UI team's version also swaps lighting for a sun/moon button and adds
 * West Gate's view picker; Red Hills has one lighting and one view so far, so
 * the engine's own toggle is kept until it has more.
 */
export function ViewControls(props: ViewToggleProps) {
  return (
    <>
      <ViewToggle {...props} />
      <MapCorner label={props.label} />
    </>
  )
}
