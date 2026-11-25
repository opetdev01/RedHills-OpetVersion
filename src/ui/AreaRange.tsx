import type { BuildingIndexProps } from 'map-engine/core'
import { FLAT_FIGURES } from './flat-figures.ts'
import './AreaRange.css'

/**
 * The area filter's slider (the user, 2026-11-25: "filter by area, like a
 * scroller"): one track with two handles, the smallest and the largest area
 * wanted. Its ends are the smallest and largest flat on the delivered plans
 * (src/ui/flat-figures.ts), so nothing here is typed; it is not shown at all
 * while no plans are delivered. Two native range inputs laid on one track, so
 * the keyboard, a screen reader and a finger each work as they do with any
 * slider.
 */
export type Span = readonly [number, number]

const all = Object.values(FLAT_FIGURES)
export const AREA_SPAN: Span | undefined =
  all.length > 0 ? [Math.min(...all.map((flats) => flats.smallest)), Math.max(...all.map((flats) => flats.largest))] : undefined

export function AreaRange({
  span,
  value,
  unit,
  label,
  onChange,
}: {
  span: Span
  value: Span
  unit: string
  label: BuildingIndexProps['label']
  onChange: (next: Span) => void
}) {
  const locale = document.documentElement.lang || undefined
  const [low, high] = value
  const at = (area: number) => `${((area - span[0]) / (span[1] - span[0])) * 100}%`
  const say = (area: number) => `${area.toLocaleString(locale)} ${unit}`
  return (
    <div className="area-range">
      <output className="area-range__value" aria-live="polite">
        {say(low)} – {say(high)}
      </output>
      <div className="area-range__track" style={{ '--from': at(low), '--to': at(high) } as React.CSSProperties}>
        <input
          type="range"
          className="area-range__handle"
          min={span[0]}
          max={span[1]}
          step={1}
          value={low}
          aria-label={label('unit.filters.area-from')}
          aria-valuetext={say(low)}
          onChange={(event) => onChange([Math.min(Number(event.target.value), high), high])}
        />
        <input
          type="range"
          className="area-range__handle"
          min={span[0]}
          max={span[1]}
          step={1}
          value={high}
          aria-label={label('unit.filters.area-to')}
          aria-valuetext={say(high)}
          onChange={(event) => onChange([low, Math.max(Number(event.target.value), low)])}
        />
      </div>
    </div>
  )
}
