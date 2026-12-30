import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, applyDocumentLocale, createLanguageChoice, loadLanguage, readPublished, visitBroker } from 'map-engine'
import { beaconAnalytics, browserBeacon } from 'map-engine/adapters/beacon-analytics'
import { qaDoor } from 'map-engine/qa'
import { tour } from './tour.ts'
import { openQaTour } from './ui/qa-tour.tsx'
import './index.css'
import { compose, project } from './composition.ts'
import { startMapBehaviours } from './map-behaviours.ts'
import { sitePicturesOf, withSwappedPanoramas } from './site-pictures.ts'
import { setGallerySwaps } from './ui/galleries.ts'
// Red Hills shapes and sea, after every other stylesheet.
import './theme/red-hills.css'
import './ui/Chat.css'
import './ui/motion.css'

/* Everything this project adds to the map beyond the engine. */
startMapBehaviours()

const container = document.getElementById('root')

if (!container) throw new Error('Root container is missing from the document')

/*
 * The visitor's language: the link's (?lang=), then the one chosen earlier in
 * this visit, then the browser's, among those this project offers — else its
 * own. The map shows a control to switch when it offers more than one.
 */
const offered = compose()
const language = createLanguageChoice(offered.languages, offered.project.defaultLocale)
/*
 * Its words first (2026-10-15): a language other than the default is loaded
 * when a visitor reads in it, not by every visitor. The page's own loading
 * words show meanwhile. Should it not load, the map opens in the default.
 */
/*
 * And what the project's developer published from the edit version
 * (2026-10-18), read beside the words and laid over them. Nothing published,
 * or no answer within a moment, and the map shows its words as built.
 */
const [first, published] = await Promise.all([
  loadLanguage(project, language.current).catch((error: unknown) => {
    console.error('the "' + language.current + '" words could not be loaded:', error)
    return undefined
  }),
  readPublished('/api/content'),
])
/*
 * And this project's own pictures published with it (src/site-pictures.ts): the
 * cards' galleries replaced through the card, the masterplan's panoramas in the
 * data the map is composed from.
 */
const swaps = sitePicturesOf(published?.pictures)
setGallerySwaps(swaps)
const withEdits = <T extends { panoramaAssets?: object }>(data: T): T =>
  published
    ? {
        ...data,
        content: published,
        ...(data.panoramaAssets ? { panoramaAssets: withSwappedPanoramas(data.panoramaAssets as Parameters<typeof withSwappedPanoramas>[0], swaps) } : {}),
      }
    : data
let composition = first ? compose(language.current, withEdits(first)) : compose()

// The document's language, direction and title come from the catalogue, not
// from `index.html` (AD-13).
applyDocumentLocale(document, composition.catalogue)

const root = createRoot(container)

/*
 * What visitors do, sent to this project's receiver (`api/visits.ts`) when
 * `VITE_VISITS_URL` gives its address — `/api/visits` on a deployment that keeps
 * them. Unset, nothing is sent: working on the map on your own machine counts
 * nothing. Each batch names a random visit, made per page load and stored
 * nowhere, so nothing here says who anybody is.
 */
const visitsUrl = import.meta.env['VITE_VISITS_URL']
/*
 * And the broker whose link brought the visit (2026-10-18): `?b=K7Q2`, or the one
 * this device remembers from such a link in the last thirty days. Only the code
 * travels; the visitor sees nothing of it.
 */
const analytics = visitsUrl ? beaconAnalytics({ url: visitsUrl, broker: visitBroker() }, browserBeacon()) : undefined

/*
 * Opet QA's test sessions on real phones (2026-12-22, as West Gate's): a tester
 * scans a QR code from a Run, and Opet QA's Probe walks this map on the phone.
 * For every visitor the door only looks for `#qa=` in the address and stops:
 * nothing is loaded and nothing is sent. The key is Opet QA's public key (it can
 * check a code and cannot make one), so it is safe to publish.
 * The 3D tour is handed to it by model, as the tour's settings key it
 * (project/tour.ts); src/ui/qa-tour.tsx opens one, only when the Probe asks.
 */
const qa = qaDoor({
  origin: 'https://opet-qa.vercel.app',
  publicKey: { kty: 'EC', crv: 'P-256', x: 'Ub9ZwCu7wf6-wAGSZW1H9KoNI6iRJk-A65zdXWU9gr8', y: 'BzdFSJhuh4U_HyTLdHmD4xxlofziGDUD_aQO-BkSJOU' },
  tour: {
    buildings: Object.keys(tour.buildings),
    open: openQaTour,
  },
})

/*
 * No real `availability` is handed to the map, nor asked for (the client, 2026-12-14): the
 * links go to clients and brokers, who must not see what is for sale. TRIAL (the user,
 * 2026-12-30): one made-up price, as the review film had it, so the sample payment plan
 * (project/presentation.ts) can be tried. Never the sales sheet.
 */
const TRIAL_PRICES = {
  generatedAt: new Date().toISOString(),
  records: [{ scope: 'building' as const, id: 'b07', available: 1, reserved: 0, total: 1 }],
  units: [{ building: 'b07', level: 'G', flat: 2, status: 'available' as const, price: { amount: 5000000, currency: 'EGP' } }],
}
const draw = () => {
  root.render(
    <StrictMode>
      <App {...composition} availability={TRIAL_PRICES} analytics={analytics} language={language} qa={qa} />
    </StrictMode>,
  )
}

/*
 * Another language: its words loaded, then every word again, and the page
 * turned to read in it — right to left for Arabic. A visitor who chose again
 * while they loaded is shown their latest choice, not this one.
 */
language.subscribe(() => {
  const chosen = language.current
  loadLanguage(project, chosen).then(
    (ready) => {
      if (language.current !== chosen) return
      composition = compose(chosen, withEdits(ready))
      applyDocumentLocale(document, composition.catalogue)
      draw()
    },
    (error: unknown) => console.error('the "' + chosen + '" words could not be loaded:', error),
  )
})

draw()
