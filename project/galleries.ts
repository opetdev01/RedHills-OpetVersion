/**
 * Which shared gallery each building's page shows (the user, 2026-12-21, marked on the
 * masterplan's first view: red gallery 01, blue gallery 02). Keyed by the map's own ids;
 * the comment is the client's number the visitor reads. The card keeps the building's own
 * picture first; the shared gallery follows it. The hotel's pictures are its own, by its
 * type (assets/units/hotel/). The pictures are taken by scripts/take-shared-gallery.mjs
 * into assets/units/<gallery>/.
 */
export const sharedGalleries = {
  b07: 'gallery-01', // Building 1
  b06: 'gallery-01', // Building 2
  b05: 'gallery-01', // Building 3
  b04: 'gallery-01', // Building 4
  b01: 'gallery-01', // Building 7
  b03: 'gallery-02', // Building 5
  b08: 'gallery-02', // Building 8
  b09: 'gallery-02', // Building 9
  b10: 'gallery-02', // Building 10
} as const satisfies Readonly<Record<string, string>>
