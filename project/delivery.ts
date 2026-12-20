import { BUILDING_KINDS, PLACEHOLDER_UNITS } from './placeholder-units.ts'
import floorPlans from './floor-plans.json' with { type: 'json' }

/**
 * What the artwork teams send: the frames and the overlays.
 *
 * A frame is one camera position. `tiled` for a view the visitor zooms deep
 * into, `still` for one served as a single picture — a tiled frame costs
 * minutes of build time and thousands of files, so use it only where zooming is
 * part of the product.
 *
 * Every variant is named, including the only one. Name them whatever the render
 * team names its files; the engine has no favourites.
 */
/**
 * Phase 01's eleven residential buildings, as the design team drew them over
 * the three masterplan views (Buildings_svgs, 2026-11-16; taken into
 * assets/buildings/ by scripts/take-building-outlines.mjs). The outlines are
 * read from the artwork by `npm run buildings`; what is written here is only
 * which file draws which building — the one thing artwork cannot say.
 *
 * The files are named `<n>-01`, and each view numbers the buildings its own
 * way, so each view has its own table. The buildings take view 1's numbers.
 * Matched by the glass-fronted building (view 1's 1, view 2's 7, view 3's 1),
 * then clockwise round the middle building (11 in every view), and checked by
 * eye: the three arched blocks with stepped pools, the four slim blocks along
 * the long pool, the two large white blocks. To be confirmed by the design team.
 * The middle building (b11, "Building 11") is no longer drawn (the user,
 * 2026-11-30: "remove svg for building 11"): its three outlines, labels and
 * badges were taken out, and it is no longer one of the buildings.
 * b02, which the visitor reads as "Building 6" (the client's B06), went the same
 * way (the user, 2026-12-01: "building 6 etshal mn el map"). View 1's files and
 * the buildings' numbers follow each id's own number, so the gap stays a gap.
 * The design team's redrawn outlines (2026-12-01, Buildings_svgs View1–View3)
 * replace all three views' files and draw b11 again, which the user brought
 * back on the map ("Rag3o"); they leave b02 out. They number the files their
 * own way; scripts/take-building-outlines.mjs renames them to the names below.
 */
const BUILDING_IDS = ['b01', 'b03', 'b04', 'b05', 'b06', 'b07', 'b08', 'b09', 'b10', 'b11'] as const
/*
 * The new outlines (2026-11-24). Views 2 and 3 number their buildings their own
 * way, matched to View 1 by eye: the large white building with balconies, the one
 * in the middle, and the ring round them in the same order from it (in View 3
 * the ring runs the other way: the cul-de-sac by 2 and 3, the gate by 7).
 */
const VIEW_2_FILES = {
  '1-01': 'b01', '2-01': 'b08', '3-01': 'b09', '4-01': 'b10', '5-01': 'b11',
  '7-01': 'b03', '8-01': 'b04', '9-01': 'b05', '10-01': 'b06', '11-01': 'b07',
} as const
const VIEW_3_FILES = {
  '1-01': 'b01', '9-01': 'b03', '8-01': 'b04', '7-01': 'b05', '6-01': 'b06',
  '5-01': 'b07', '4-01': 'b08', '3-01': 'b09', '2-01': 'b10', '11-01': 'b11',
} as const

/**
 * Where a view's placeholder labels or badges are: one file per building,
 * named by its id (2026-11-19). Made from the outlines by
 * scripts/make-placeholder-building-art.mjs until the design team draws them.
 */
const placeholderArt = (view: string, kind: 'labels' | 'badges') => ({
  folder: `placeholder/${view}/${kind}`,
  byBuilding: Object.fromEntries(BUILDING_IDS.map((id) => [id, id])),
})

/** The number in a building's id: View 1's file `<n>-01` draws `b<n>`. */
const idNumber = (id: string) => Number(id.slice(1))

export const redHillsBuildings = {
  frame: 'masterplan-1',
  /** The unit types and the hotel, each named in `strings/` (`placeholder-units.ts`). */
  types: BUILDING_KINDS.map((id) => ({ id, nameKey: `unit.type.${id}` })),
  groups: {
    residential: {
      nameKey: 'building.group.residential',
      categoryKey: 'building.category.residential',
      folders: ['masterplan-1'],
      fields: ['number', 'typeId', 'areas'],
      files: Object.fromEntries(BUILDING_IDS.map((id) => [`${idNumber(id)}-01`, id])),
      /* Each unit's type and built-up area: placeholders until the client's figures (`placeholder-units.ts`). */
      entries: BUILDING_IDS.map((id) => ({
        id,
        number: idNumber(id),
        typeId: PLACEHOLDER_UNITS[id]!.type,
        ...(PLACEHOLDER_UNITS[id]!.area !== undefined ? { areas: { buaAchieved: PLACEHOLDER_UNITS[id]!.area } } : {}),
      })),
      /* Placeholders until the design team draws them (scripts/make-placeholder-building-art.mjs). */
      labels: placeholderArt('masterplan-1', 'labels'),
      badges: placeholderArt('masterplan-1', 'badges'),
      otherFrames: {
        'masterplan-2': {
          folders: ['masterplan-2'],
          files: VIEW_2_FILES,
          labels: placeholderArt('masterplan-2', 'labels'),
          badges: placeholderArt('masterplan-2', 'badges'),
        },
        'masterplan-3': {
          folders: ['masterplan-3'],
          files: VIEW_3_FILES,
          labels: placeholderArt('masterplan-3', 'labels'),
          badges: placeholderArt('masterplan-3', 'badges'),
        },
      },
    },
  },
} as const

/**
 * The places round Red Hills, one list for both drawings of each. The first
 * four came with the Region (2026-11-08/09); the rest are Nour's "Basemap
 * roads" (2026-11-18), taken in by scripts/take-region-roads.mjs.
 */
const PLACES = [
  'old-town', 'new-marina', 'medical-center',
  'arrival-piazza', 'pharaonic-gate', 'kite-camp', 'sahl-hasheesh-medical',
  'airport', 'sand-city', 'senzo-mall',
  // Nour, 2026-12-20: Banque Misr (its own road) and the bus station (on Old Town's spot, its road Old Town's).
  'banque-misr', 'bus-station',
] as const

/** How heavy, in megabytes, each served copy of a masterplan turn may be, and the 1280-wide copy phones take. */
const MASTERPLAN_FILM = {
  ceiling: { phone: 1.4, desktop: 2.5 },
  widths: [{ width: 1280, ceiling: 2.5 }],
  widest: { phone: 1280 },
} as const

export const redHillsMapDelivery = {
  frames: {
    /*
     * The coast round Red Hills (render team, 2026-11-16: "redhills big map2",
     * the site at its centre). Tiled: a visitor zooms in from the
     * coast to the site. Its overlays were moved onto it from the earlier,
     * smaller picture by scripts/fit-region-overlays.mjs.
     */
    region: { kind: 'tiled', variants: { day: 'region-day' } },
    /*
     * Phase 01's three camera views (render team, 2026-11-15). Square on
     * purpose: the map crops to fill, so a phone shows a centred upright strip
     * and a laptop a centred band, from the same render. Tiled: a visitor
     * zooms in towards the buildings. Draft renders; the finals keep these angles.
     */
    /* New renders (2026-11-23: MP01–MP03): the same three angles from a higher camera, showing the site whole. */
    'masterplan-1': { kind: 'tiled', variants: { day: 'masterplan-1-day' } },
    'masterplan-2': { kind: 'tiled', variants: { day: 'masterplan-2-day' } },
    'masterplan-3': { kind: 'tiled', variants: { day: 'masterplan-3-day' } },
  },
  /*
   * The UI team's Region (2026-11-08/09): the site, each place's road from it,
   * and each place's mark. Drawn in this order: roads under the marks. The ids
   * are the delivery's own codes.
   */
  layers: {
    'L1.1-site-outline': { frame: 'region' },
    'L1.3-connections': { frame: 'region', parts: PLACES },
    'L1.2-destinations': { frame: 'region', parts: PLACES },
    /*
     * Where each 360° panorama stands on each masterplan view (2026-11-24):
     * one circle a panorama, named by its id. Placed by eye from the render
     * team's PanoKey.jpg at the user's word, until the render team draws them;
     * a panorama hidden on a view has no circle there (02 on View 2). Never drawn.
     * 01 and 06 had each other's circle on all three views (2026-12-01): set right
     * against the key and the pictures (06 is by the small pool and the rocks, 01 at
     * the lagoon's southern tip).
     */
    'panorama-spots-mp01': { frame: 'masterplan-1' },
    'panorama-spots-mp02': { frame: 'masterplan-2' },
    'panorama-spots-mp03': { frame: 'masterplan-3' },
  },
  /*
   * The intro (Nour, 2026-11-15): aerial waves on a beach, a 6-second loop
   * behind Start, and a surf sound with no voices. The film is Nour's 4K source,
   * "Intro Vid_1" (2026-12-02), in place of her softer 1920-wide copy; its own
   * sound is not used, the surf stays. It jumped where it looped (Nour,
   * 2026-12-03), so intro-loop is her film made to loop: from its second
   * second to its end, with its first second dissolving in over the last, so
   * its last frame runs into its first (4.6 seconds; made with ffmpeg from
   * "Intro Vid_1", scaled to 1920 wide, CRF 10).
   *
   * After Start (Nour, 2026-11-15, re-cut 2026-11-18): the waves from Nour's
   * film, dissolving into the region's opening view as a bare picture, then
   * its marks fading in. Her closer view of the coast is left out. Both
   * pictures are captured from the map itself at 1920x960 — the opening view's
   * own 2:1 shape, so the film and the map fill any screen the same way and
   * the engine's fade onto the map is from the same picture.
   * Recapture them whenever the region's picture or opening view changes.
   */
  clips: {
    intro: 'intro-loop',
    introSound: 'intro-sound',
    transitions: {
      'after-start': 'after-start',
      /*
       * The masterplan's turns between its three views (render team,
       * 2026-11-23: "1-2_6k_1sec", "2-3_6k_1sec", "3-1_6k_1sec"), one second
       * each. One flight round the site: each film one way; the other way plays it backwards.
       * Delivered at the renders' own 6K size, which ffmpeg encodes at under 1% of real
       * time; the map never serves a film wider than 1920, so the files in
       * assets/clips/ are the delivered films scaled to 1920×1920 first (x264,
       * CRF 10, near-lossless). Scale them again whenever the films are re-delivered.
       * Square footage full of fine detail, so over the 0.8 and 1.6 MB defaults;
       * but the 8 MB ceiling they had kept them at the finest quality, 7 MB a turn.
       * Held lower now (2026-12-01, "what to fix"): 1.4 MB a phone, 2.5 MB a
       * desktop, and a 1280-wide copy at 2.5 MB that phones take instead of the
       * widest — the same to the eye (scored by `npm run clips`).
       */
      'masterplan-1-to-2': { film: 'masterplan 1-2', ...MASTERPLAN_FILM },
      'masterplan-2-to-3': { film: 'masterplan 2-3', ...MASTERPLAN_FILM },
      'masterplan-3-to-1': { film: 'masterplan 3-1', ...MASTERPLAN_FILM },
      'masterplan-2-to-1': { reverseOf: 'masterplan-1-to-2' },
      'masterplan-3-to-2': { reverseOf: 'masterplan-2-to-3' },
      'masterplan-1-to-3': { reverseOf: 'masterplan-3-to-1' },
    },
  },
} as const

/**
 * The client's building numbers against the map's buildings (2026-11-25, the
 * client's numbered site plan): the map's ids came from our own outlines and
 * run the other way round the top of the site, so the client's 1 is our b07.
 * Matched by laying the site plan's numbered blocks over masterplan view 1
 * (.capture/match-numbers.py, every block within 15 px). The unnumbered block
 * on the site plan is b11. The names the visitor reads follow the client
 * (strings/: building.<id>.name); the plans and the sales sheet arrive by the
 * client's numbers and are put on the building they belong to here.
 */
export const CLIENT_BUILDINGS = {
  b01: 'b07',
  b02: 'b06',
  b03: 'b05',
  b04: 'b04',
  b05: 'b03',
  b07: 'b01',
  b08: 'b08',
  b09: 'b09',
  b10: 'b10',
} as const

/**
 * The floor plans of the buildings the client has delivered (2026-11-24:
 * FinalData, B01 B02 B03 B04 B08), with no 3D model. Each floor is a picture
 * and the client's outline of each flat on it; each flat carries the client's
 * code. Laid out by scripts/take-floor-plans.mjs into assets/floor-plans/ and
 * floor-plans.json; served by `npm run scenes`.
 */
export const redHillsFloorPlans = Object.fromEntries(
  Object.entries(floorPlans).map(([client, floors]) => {
    const building = CLIENT_BUILDINGS[client as keyof typeof CLIENT_BUILDINGS]
    return [building, { serves: { buildings: [building] }, floors }]
  }),
)
