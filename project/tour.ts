import extents from './tour-extents.json' with { type: 'json' }
import sky from './tour-sky.json' with { type: 'json' }

/**
 * The 3D tour of each unit type (2026-11-23): the type's splat (a 3D model made
 * of many soft coloured points), opened from the unit card's Virtual tour
 * button. Every building of a type shows that type's model, so the tour's
 * buildings are keyed by the unit type's id rather than by a building group —
 * this project has one group for all eleven buildings.
 *
 * Each model comes in the 3D team's package (2026-11-25), a full one for a PC
 * and a lighter one for a phone, with its floors, the black base under the
 * site and the sky: all taken in by scripts/take-tours.mjs. No interiors.
 *
 * Nothing here is typed by hand: every figure is worked out from the model's
 * own points in metres (Z up) — its solid part and its ground — which
 * scripts/measure-tours.mjs reads from the model into tour-extents.json. A re-delivered model frames itself after
 * running that script again. The shares below are how this project frames a
 * building, not measurements.
 *
 * Plain settings: src/tour.ts checks them with the engine's `defineTour`, since
 * this folder imports nothing.
 */

/** Degrees above the horizon the view starts from. */
const START_ELEVATION = 30
/** The narrower half-angle of the view, in degrees, on a wide screen and on an upright phone (the engine's 55° and 75° views). */
const HALF_VIEW = { wide: 27.5, upright: 19 }
/**
 * How much of the room round the model is kept at the start: under 1 because
 * the model is framed by the ball round it, which is roomier than its box.
 */
const MARGIN = 0.85
/** How close the view may come, against the ball round the model, and how far out, against where an upright phone starts. */
const ZOOM_IN = 1.2
const ZOOM_OUT = 1.0
/** Degrees above the horizon the eye may sink to: lower shows what hangs under the ground. */
const LOWEST_ELEVATION = 15

/** What scripts/measure-tours.mjs read from the model: its solid part and its ground's height. */
type Extent = { min: readonly number[]; max: readonly number[]; ground: number }

function framing({ min, max, ground }: Extent) {
  const [x0 = 0, y0 = 0] = min
  const z0 = ground
  const [x1 = 0, y1 = 0, z1 = 0] = max
  const middle = [(x0 + x1) / 2, (y0 + y1) / 2] as const
  const height = z1 - z0
  const span = Math.max(x1 - x0, y1 - y0)
  const radius = Math.hypot(x1 - x0, y1 - y0, height) / 2
  const lookAt = z0 + height / 2
  const away = (halfView: number) => (MARGIN * radius) / Math.sin((halfView * Math.PI) / 180)
  const from = (distance: number) => {
    const up = (START_ELEVATION * Math.PI) / 180
    return [middle[0], middle[1] - distance * Math.cos(up), lookAt + distance * Math.sin(up)] as [number, number, number]
  }
  const wide = away(HALF_VIEW.wide)
  const upright = away(HALF_VIEW.upright)
  return {
    target: [middle[0], middle[1], lookAt] as [number, number, number],
    start: from(wide),
    startUpright: from(upright),
    focus: [middle[0], middle[1]] as [number, number],
    reach: span / 2,
    targetHeight: [z0, z1] as [number, number],
    /*
     * The zoom held tighter (the user, 2026-12-02: "Gaussian locking … tighter zoom
     * limits"): in no closer than the building's own size, so it never fills past the
     * screen; out no farther than a little beyond where the view starts.
     */
    distance: [radius * ZOOM_IN, upright * ZOOM_OUT] as [number, number],
    lowestAngle: 90 - LOWEST_ELEVATION,
    lowestEye: z0 + height * 0.1,
    farthestEye: upright * 1.5,
  }
}

/**
 * The floors' names, from the ground up (2026-11-25): the floor plans' own
 * words. Each model's floors are measured from it (scripts/measure-tours.mjs,
 * its floors.json), and it is named as many floors as were found: Types A and
 * B four, as their floor plans, Type C five.
 */
const FLOOR_KEYS = ['plans.floor.ground', 'plans.floor.first', 'plans.floor.second', 'plans.floor.third', 'plans.floor.fourth']

export const redHillsTour = {
  buildings: Object.fromEntries(
    Object.entries(extents as Record<string, Extent & { floors: number }>).map(([type, extent]) => [
      type,
      {
        folder: type,
        floorKeys: FLOOR_KEYS.slice(0, extent.floors),
        ...framing(extent),
        // The 3D team's sky round the model, turned as their page turns it, their grey under the horizon (scripts/take-tours.mjs).
        sky: `${type}/sky.jpg`,
        ...(sky as Record<string, { skyTurn: number; below: string }>)[type],
      },
    ]),
  ),
  floorKeys: FLOOR_KEYS.slice(0, 4),
  units: {},
  insides: [],
  /*
   * A building's tour fetched while its card shows, code and model together, so a tap
   * finds it ready ("Red Hills map: what to fix", 2026-12-01: a tour took about 30
   * seconds to open). The engine's own; it fetches nothing for a visitor saving data.
   */
  preload: 'card' as const,
  /*
   * The tour turns and zooms more gently (the user, 2026-12-02: "Gaussian locking (zoom
   * and turn speed)"): a drag turns the building half as far as the engine's own pace, a
   * wheel or a pinch zooms three quarters as far. Multiples of the engine's speed, chosen
   * by feel; the building turning by itself keeps its own pace.
   */
  turnSpeed: 0.5,
  zoomSpeed: 0.75,
}

/**
 * Which model each building's tour shows, by building id, where it is not its unit
 * type's own (2026-12-02): Buildings 2, 3 and 4 — and 7, once its data arrives —
 * show Building 1's model; Buildings 5, 8, 9 and 10 show Building 2's as it was.
 * Building 1 is b07 (type B), Building 2 b06 (type A); the names are project/strings/.
 */
export const tourModelOf: Readonly<Record<string, string>> = {
  b06: 'type-b',
  b05: 'type-b',
  b04: 'type-b',
  b01: 'type-b',
  b03: 'type-a',
  b08: 'type-a',
  b09: 'type-a',
  b10: 'type-a',
}
