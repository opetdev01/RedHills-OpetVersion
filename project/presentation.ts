/**
 * What the product looks like: which altitudes exist, and the words its ids wear.
 *
 * **The ladder is declared, not derived.** A frame existing is not the same fact
 * as the product being able to show it, so list an altitude only once it
 * renders — a rung that leads nowhere reads to a visitor as broken rather than
 * unfinished.
 *
 * Anything absent from a `*Keys` map is not offered. A control the product
 * cannot name is absent rather than shown as its own id.
 */
export const redHillsMapPresentation = {
  ladder: [
    { id: 'region', labelKey: 'altitude.region.name', frames: ['region'] },
  ],
  /** The variant a frame must carry for its altitude to be offered at all. */
  defaultVariant: 'day',
  variantKeys: { day: 'view.variant.day' },
  frameKeys: {},
  layerKeys: {
    'L1.1-site-outline': 'analysis.layer.site-outline',
    'L1.2-destinations': 'analysis.layer.destinations',
    'L1.3-connections': 'analysis.layer.connections',
  },
  partKeys: {
    helipad: 'analysis.part.helipad',
    'old-town': 'analysis.part.old-town',
    'new-marina': 'analysis.part.new-marina',
    'medical-center': 'analysis.part.medical-center',
  },
  /** The site and the places are the view, so they open drawn; a road shows once its place is chosen. */
  defaultLayers: [
    'L1.1-site-outline',
    'L1.2-destinations-helipad',
    'L1.2-destinations-old-town',
    'L1.2-destinations-new-marina',
    'L1.2-destinations-medical-center',
  ],
  /** The places are chosen among, one at a time, by tapping each one's mark. */
  choices: {
    region: [
      { id: 'helipad', labelKey: 'analysis.part.helipad', targetLayer: 'L1.2-destinations-helipad', layers: ['L1.3-connections-helipad'] },
      { id: 'old-town', labelKey: 'analysis.part.old-town', targetLayer: 'L1.2-destinations-old-town', layers: ['L1.3-connections-old-town'] },
      { id: 'new-marina', labelKey: 'analysis.part.new-marina', targetLayer: 'L1.2-destinations-new-marina', layers: ['L1.3-connections-new-marina'] },
      { id: 'medical-center', labelKey: 'analysis.part.medical-center', targetLayer: 'L1.2-destinations-medical-center', layers: ['L1.3-connections-medical-center'] },
    ],
  },
  /** Each place's pin, dot and name drawn live where its mark puts them, in the visitor's language. */
  placeMarks: ['region'],
  /**
   * Each road draws itself from the site out to its place when chosen, along
   * its own line, at one pace. The origin is measured from the site outline
   * (src/composition.ts and map.config.ts), never typed.
   */
  reveals: {
    from: 'L1.1-site-outline',
    layers: [
      'L1.3-connections-helipad',
      'L1.3-connections-old-town',
      'L1.3-connections-new-marina',
      'L1.3-connections-medical-center',
    ],
  },
  revealPace: { longestMs: 1800, along: 'path' },
} as const
