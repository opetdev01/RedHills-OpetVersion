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
/** The four places round Red Hills, one list for both drawings of each. */
const PLACES = ['helipad', 'old-town', 'new-marina', 'medical-center'] as const

export const redHillsMapDelivery = {
  frames: {
    region: { kind: 'still', variants: { day: 'region-day' } },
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
