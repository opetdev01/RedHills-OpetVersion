import { availabilityResponse } from 'map-engine/api/serve-availability'
import { blobSnapshotStore } from 'map-engine/adapters/blob-snapshot-store'

/**
 * What is still for sale, for the map.
 *
 * The map asks here rather than reading the store itself, so the store keeps
 * its key and stays private — with the visits and the dashboard's day
 * summaries beside the snapshot, never readable by anybody who guesses an
 * address. Answered from the edge's copy for a minute at a time.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `AVAILABILITY_SNAPSHOT_URL` | where the refresh job publishes the snapshot |
 * | `BLOB_READ_WRITE_TOKEN` | the store's key, shared with the other jobs |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 */
// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(): Promise<Response> {
  const url = process.env['AVAILABILITY_SNAPSHOT_URL']
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'

  // Not set up: nothing for sale to show, which the map takes as no availability.
  if (!url) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })

  return availabilityResponse(blobSnapshotStore({ url, key: 'availability.json', access, ...(token ? { writeToken: token } : {}) }, { fetch }))
}
