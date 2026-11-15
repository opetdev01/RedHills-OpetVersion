import en from './strings/en.json' with { type: 'json' }
import { redHillsMapPresentation } from './presentation.ts'

/**
 * Pure content. This folder imports nothing — not a type, not a helper — which
 * is what lets it be lifted out and replaced wholesale.
 *
 * The generated files under `data/` are added here as the asset commands write
 * them: `frames` and `assets` from `npm run assets`, `layerAssets` from
 * `npm run layers`. Until then this project has no artwork and its ladder is
 * empty, which is correct rather than broken.
 */
export const redHillsMap = {
  /**
   * Each language is a sibling file and a line here; the build holds them to
   * the same words. The default comes with the page; each other loads when a
   * visitor reads in it, so nobody downloads a language they do not read.
   */
  catalogues: { en, ar: () => import('./strings/ar.json', { with: { type: 'json' } }), fr: () => import('./strings/fr.json', { with: { type: 'json' } }), de: () => import('./strings/de.json', { with: { type: 'json' } }) },
  defaultLocale: 'en',
  presentation: redHillsMapPresentation,
}
