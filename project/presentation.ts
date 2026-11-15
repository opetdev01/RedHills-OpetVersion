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
    'route-helipad': 'analysis.layer.route-helipad',
    'route-old-town': 'analysis.layer.route-old-town',
    'route-marina': 'analysis.layer.route-marina',
    'route-medical-center': 'analysis.layer.route-medical-center',
  },
  partKeys: {},
} as const
