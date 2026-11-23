import { PlaceTrips } from './PlaceTrips.tsx'
import { AirportCard } from './AirportCard.tsx'

/**
 * What the engine's product-name corner carries instead of a name (it is always
 * on the page): every place card's drive (PlaceTrips) and the airport's card,
 * held still on the screen (AirportCard).
 */
export function PlaceShell() {
  return (
    <>
      <PlaceTrips />
      <AirportCard />
    </>
  )
}
