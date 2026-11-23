import { useFormat } from 'map-engine/core'
import distances from './place-distances.json'

const known: Record<string, { metres: number; minutes: number } | undefined> = distances

/**
 * The drive on every place's card (Nour, 2026-11-22, "location buttons"):
 * about how long, and how far, under each name — "4 min · 2.2 km". Measured
 * along each place's road by scripts/region-distances.mjs into
 * place-distances.json beside this file, and worded by the engine in the
 * visitor's language.
 *
 * The engine puts a place's name in its card but has no slot for words on
 * every card (its ChoiceNote is under the chosen one only), so each place's
 * drive is handed to its card as `--place-trip`, which src/ui/PlaceMarks.css
 * writes under the name. A place with no measured road shows none, rather
 * than a guess.
 */
export function PlaceTrips() {
  const format = useFormat()
  const rules = Object.entries(known)
    .flatMap(([id, trip]) =>
      trip
        ? [`:is(.place-mark,.place-card)[data-member=${JSON.stringify(id)}]{--place-trip:${JSON.stringify(`${format.duration(trip.minutes)} · ${format.distance(trip.metres)}`)}}`]
        : [],
    )
    .join('\n')
  return <style>{rules}</style>
}
