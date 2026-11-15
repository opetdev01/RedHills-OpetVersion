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
export const redHillsMapDelivery = {
  frames: {
    region: { kind: 'still', variants: { day: 'region-day' } },
  },
  layers: {
    'route-helipad': { frame: 'region' },
    'route-old-town': { frame: 'region' },
    'route-marina': { frame: 'region' },
    'route-medical-center': { frame: 'region' },
  },
} as const
