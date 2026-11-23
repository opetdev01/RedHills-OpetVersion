import { defineTour } from 'map-engine/tour'
import { redHillsTour } from '@project/tour.ts'

/** The 3D tour's settings, checked by the engine: a mistake stops the map's start, naming where. */
export const tour = defineTour(redHillsTour)
