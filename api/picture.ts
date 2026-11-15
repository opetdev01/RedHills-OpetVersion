import { pictureResponse } from 'map-engine/api/edit-pictures'
import { blobContentStore } from 'map-engine/adapters/blob-content-store'

/**
 * A card's picture the project's developer replaced, one size at a time.
 *
 * Read from the private store with its key, and cached for good: a picture's
 * name is its hash, so it never changes. Anything but a replaced picture's
 * name is answered 404.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `BLOB_READ_WRITE_TOKEN` | the store's key, shared with the other jobs |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 */
// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(request: Request): Promise<Response> {
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'
  if (!token) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
  return pictureResponse(blobContentStore({ token, access }, { fetch }), new URL(request.url).searchParams.get('p'))
}
