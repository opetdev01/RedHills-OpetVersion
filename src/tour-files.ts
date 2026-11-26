import type { TourFile } from 'map-engine/tour'
import './tour-look.css'

/**
 * Where the 3D tour's files are served, kept out of the map's start-up code:
 * the unit card loads this only when a tour is opened. Each unit type's model
 * is assets/tour/<type>/scene.sog, taken in by scripts/take-tours.mjs.
 *
 * The 3D team delivers each model twice (2026-11-25): a full one for a PC
 * (about 22 MB) and a lighter one for a phone (about 5 MB), in
 * assets/tour/<type>/phone/, with the black base under it fitted to it. A
 * phone or tablet — a touch screen, or a narrow one — is served the lighter
 * model and its base; the floors and the sky are the same.
 */
const all = import.meta.glob<string>('../assets/tour/**/*', { eager: true, query: '?url', import: 'default' })
const PHONE = '(pointer: coarse), (max-width: 40rem)'
const OWN = /^([^/]+)\/(scene\.sog|plane\.json)$/

export const tourFile: TourFile = (name) => {
  const own = OWN.exec(name)
  if (own && window.matchMedia(PHONE).matches) {
    const light = all[`../assets/tour/${own[1]}/phone/${own[2]}`]
    if (light) return light
  }
  return all[`../assets/tour/${name}`]
}
