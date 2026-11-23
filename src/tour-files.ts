import type { TourFile } from 'map-engine/tour'

/**
 * Where the 3D tour's files are served, kept out of the map's start-up code:
 * the unit card loads this only when a tour is opened. Each unit type's model
 * is assets/tour/<type>/scene.sog, unpacked with `npx map-tour`.
 */
const all = import.meta.glob<string>('../assets/tour/**/*', { eager: true, query: '?url', import: 'default' })
export const tourFile: TourFile = (name) => all[`../assets/tour/${name}`]
