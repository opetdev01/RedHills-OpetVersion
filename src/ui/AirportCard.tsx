import { useText } from 'map-engine/core'
import { redHillsMapPresentation } from '@project/presentation.ts'
import './AirportCard.css'

/** The place beyond the map's edge, whose card stays on the screen. */
const OFF_MAP = 'airport'

/**
 * Hurghada Airport's card, held still on the screen (Nour, 2026-11-23): the
 * airport lies beyond the top of the map, so its card does not move with the
 * map. It stays in view while the visitor pans and zooms. It is drawn like
 * every other place card, by src/ui/PlaceMarks.css and place-buttons.css.
 * Pressing it chooses the airport as pressing its mark does: it presses the
 * engine's own mark, so the engine still decides what choosing means.
 */
export function AirportCard() {
  const text = useText()
  const choose = () => document.querySelector<HTMLElement>(`.place-mark[data-member="${OFF_MAP}"]`)?.click()
  return (
    <button type="button" className="place-card" data-member={OFF_MAP} onClick={choose}>
      <span className="place-card__pill">{text(redHillsMapPresentation.partKeys[OFF_MAP])}</span>
    </button>
  )
}
