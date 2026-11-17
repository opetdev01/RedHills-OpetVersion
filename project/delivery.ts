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
 */
const BUILDING_IDS = ['b01', 'b02', 'b03', 'b04', 'b05', 'b06', 'b07', 'b08', 'b09', 'b10', 'b11'] as const
const VIEW_2_FILES = {
  '7-01': 'b01', '8-01': 'b02', '9-01': 'b03', '10-01': 'b04', '1-01': 'b05', '2-01': 'b06',
  '3-01': 'b07', '4-01': 'b08', '5-01': 'b09', '6-01': 'b10', '11-01': 'b11',
} as const
const VIEW_3_FILES = {
  '1-01': 'b01', '10-01': 'b02', '9-01': 'b03', '8-01': 'b04', '7-01': 'b05', '6-01': 'b06',
  '5-01': 'b07', '4-01': 'b08', '3-01': 'b09', '2-01': 'b10', '11-01': 'b11',
} as const

export const redHillsBuildings = {
  frame: 'masterplan-1',
  groups: {
    residential: {
      nameKey: 'building.group.residential',
      categoryKey: 'building.category.residential',
      folders: ['masterplan-1'],
      fields: ['number'],
      files: Object.fromEntries(BUILDING_IDS.map((id, i) => [`${i + 1}-01`, id])),
      entries: BUILDING_IDS.map((id, i) => ({ id, number: i + 1 })),
      otherFrames: {
        'masterplan-2': { folders: ['masterplan-2'], files: VIEW_2_FILES },
        'masterplan-3': { folders: ['masterplan-3'], files: VIEW_3_FILES },
      },
    },
  },
} as const

/** The four places round Red Hills, one list for both drawings of each. */
const PLACES = ['helipad', 'old-town', 'new-marina', 'medical-center'] as const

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
  },
} as const
