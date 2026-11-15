import { contentResponse } from 'map-engine/api/serve-content'
import { blobContentStore } from 'map-engine/adapters/blob-content-store'

/**
 * What the project's developer published from the edit version, for the map.
 *
 * The map asks here rather than reading the store itself, so the store keeps
 * its key and stays private. Answered from the edge's copy for a minute at a
 * time, so a publish reaches visitors within a minute.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `BLOB_READ_WRITE_TOKEN` | the store's key, shared with the other jobs |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 */
// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(): Promise<Response> {
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'

  // Not set up: nothing published, which the map takes as its words as built.
  if (!token) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })

  return contentResponse(blobContentStore({ token, access }, { fetch }))
}
