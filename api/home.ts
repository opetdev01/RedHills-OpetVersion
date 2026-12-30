import { homePage } from 'map-engine/api/serve-home'
import { withPublished } from 'map-engine/api/serve-content'
import { blobContentStore } from 'map-engine/adapters/blob-content-store'
import { redHillsMap } from '../project/index.ts'
import previews from '../project/data/preview-assets.json' with { type: 'json' }

/**
 * A link to one home: /h/b07/G/2, answered with the map's page and the
 * picture and name a chat shows beside it (one rule in vercel.json).
 *
 * The map shares such links once `presentation.homeLink.preview` is true. The
 * photos are made by `npm run previews` from assets/previews/. Needs nothing
 * set; with the store's key, a building the developer renamed has its new name.
 */
const token = process.env['BLOB_READ_WRITE_TOKEN']
const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'
const published = withPublished(token ? blobContentStore({ token, access }, { fetch }) : undefined)

// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(request: Request): Promise<Response> {
  return homePage(request, { project: await published(redHillsMap), previews, fetch })
}
