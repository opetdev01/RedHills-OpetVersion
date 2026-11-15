import { placeOf, projectWords, receiveVisits } from 'map-engine/api/receive-visits'
import { blobVisitStore } from 'map-engine/adapters/blob-visit-store'
import { redHillsMap } from '../project/index.ts'
import brokerList from '../project/data/brokers.json' with { type: 'json' }

/**
 * Keep what visitors do, one batch at a time.
 *
 * The map posts each batch here when `VITE_VISITS_URL` is `/api/visits`.
 * Only the exact shape the map sends is kept; anything else is refused and
 * nothing is written. Each batch names a random visit, made per page load and
 * stored nowhere on the visitor's device. With it is kept the country and city
 * Vercel's network placed the request in (`placeOf`) — never the address or
 * anything finer, and nothing the map sends.
 *
 * What the deployment needs, server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `BLOB_READ_WRITE_TOKEN` | write access to the store, shared with the refresh job |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 */
// What a visit may name: this map's own ids. A batch naming anything else is refused.
const known = projectWords(redHillsMap)

// The brokers' codes (2026-10-18): a visit's broker is kept only when it is one of them.
const brokers = new Set(Object.keys(brokerList))

// A named POST export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function POST(request: Request): Promise<Response> {
  const writeToken = process.env['BLOB_READ_WRITE_TOKEN']
  // As the store was made — its token does not say. Private unless told otherwise.
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'

  // Not set up to keep anything: said in the logs, never to whoever posted
  // (2026-10-14) — the address is public, and how the deployment is set up is
  // nobody's business there. The map reads no answer, so this costs a visitor nothing.
  if (!writeToken) {
    console.error('visits: the deployment is missing BLOB_READ_WRITE_TOKEN, so nothing is kept')
    return new Response(null, { status: 503 })
  }

  const result = await receiveVisits(await request.text(), {
    store: blobVisitStore({ writeToken, access }, { fetch }),
    place: placeOf(request.headers),
    known,
    brokers,
  })

  // What went wrong is for the logs: an answer naming the rule or the store's own error would teach a forger.
  // Quoted, so a field name a stranger chose cannot start a line of its own in the logs.
  if (result.problem) console.warn('visits: not kept,', JSON.stringify(result.problem))
  return new Response(null, { status: result.status })
}
