import { asProjectData } from 'map-engine/api/chat'
import { chatModelFromSettings } from 'map-engine/api/chat-settings'
import { editAction } from 'map-engine/api/edit-data'
import { atTheEditVersion } from 'map-engine/api/edit-host'
import { summariseLive } from 'map-engine/api/summarise-days'
import { makePicture, MOST_UPLOAD_BYTES } from 'map-engine/api/edit-pictures'
import { blobContentStore } from 'map-engine/adapters/blob-content-store'
import sharp from 'sharp'
/*
 * The engine's own check of a published layer, so a layer this server writes is
 * one the map can read. Reached by its file because the engine does not export
 * it (2026-12-23): when it does, import it from the package and delete this path.
 */
import { contentLayerSchema } from '../node_modules/map-engine/dist/src/engine/schema/content-layer.js'
import panoramaAssets from '../project/data/panorama-assets.json' with { type: 'json' }
import { redHillsMapPresentation } from '../project/presentation.ts'
import { GALLERY_KEY, isSitePicture, PANORAMA_KEY, type SwappedPicture } from '../src/site-pictures.ts'
import { overwritingFetch } from '../src/overwriting-fetch.ts'
import { blobSnapshotArchive } from 'map-engine/adapters/blob-snapshot-store'
import { blobSummaryStore, blobVisitArchive, visitMemory } from 'map-engine/adapters/blob-visit-store'
import brokerList from '../project/data/brokers.json' with { type: 'json' }
import { redHillsMap } from '../project/index.ts'

/**
 * The edit version's server: the project's developer translates what they
 * wrote, publishes it, and restores an earlier version.
 *
 * The page sends what was typed in the `x-edit-password` header. A wrong
 * password waits a second. Only the texts the edit version offers can be
 * published, in every language this project speaks.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `EDIT_PASSWORD` | the developer's password, at least 16 characters. Unset or shorter, the edit version is shut |
 * | `EDIT_HOST` | the edit version's own address. At any other, or unset, this answers 404 |
 * | `BLOB_READ_WRITE_TOKEN` | the blob store, shared with the other jobs: every published version is kept there |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 * | `CHAT_PROVIDER`, `CHAT_API_KEY`… | the project's AI, as the chat uses it: it translates. Unset, nothing can be translated |
 *
 * And this project's own pictures (2026-12-23, src/site-pictures.ts): the
 * buildings' card galleries and the masterplan's 360° panoramas, which the
 * engine's server does not replace. `site-picture` makes a replacement with the
 * engine's own picture maker, behind the same password; a publish carries them
 * in the same layer, beside whatever the engine's server writes.
 */
const project = asProjectData(redHillsMap)

/** The masterplan's panoramas the client may replace: those it names on the masterplan's spots. */
const PANORAMAS = panoramaAssets as Readonly<Record<string, { path: string; widths: readonly { width: number; path: string }[] }>>
const OFFERED_PANORAMAS = new Set(Object.keys(redHillsMapPresentation.panoramas?.names ?? {}))
/* The 360° views' names (2026-12-24): texts the engine's server does not offer, so this one checks and keeps them. */
const SITE_TEXTS: ReadonlySet<string> = new Set(Object.values(redHillsMapPresentation.panoramas?.names ?? {}))
/** A gallery picture as the site serves it: one of the bundle's own files. */
const SERVED_ASSET = /^assets\/[A-Za-z0-9._-]+\.webp$/

type Answer = { status: number; body: unknown }

/** A picture as this deployment serves it, measured: what a replacement is checked against. */
async function measured(path: string, request: Request): Promise<{ width: number; height: number } | undefined> {
  const response = await fetch(new URL('/' + path, request.url)).catch(() => undefined)
  if (!response?.ok) return undefined
  const meta = await sharp(new Uint8Array(await response.arrayBuffer())).metadata().catch(() => undefined)
  return meta?.width && meta.height ? { width: meta.width, height: meta.height } : undefined
}

/**
 * A replacement for one of this project's own pictures, made by the engine's
 * picture maker: the same shape as the one it replaces and at least as big,
 * every size made fresh from it and kept, named by its hash.
 */
async function sitePicture(body: Record<string, unknown>, request: Request, store: ReturnType<typeof blobContentStore>): Promise<Answer> {
  const { key, image, paths } = body
  if (typeof key !== 'string' || typeof image !== 'string') return { status: 400, body: { problem: 'a key and a picture are needed' } }
  let original: { picture: SwappedPicture; measure: string } | undefined
  const panorama = PANORAMA_KEY.exec(key)
  if (panorama) {
    const id = panorama[1]!
    const asset = PANORAMAS[id]
    if (!asset || !OFFERED_PANORAMAS.has(id)) return { status: 400, body: { problem: `"${id}" is not a panorama the dashboard changes` } }
    /*
     * Measured against its smaller delivered size: the engine's picture maker takes
     * nothing wider than 8000 pixels, and the larger was delivered at 8192. Both
     * sizes are still made from the replacement.
     */
    const smallest = [...asset.widths].sort((a, b) => a.width - b.width)[0] ?? { path: asset.path }
    original = { picture: { path: asset.path, widths: asset.widths }, measure: smallest.path }
  } else if (GALLERY_KEY.test(key)) {
    const { desktop, phone } = (typeof paths === 'object' && paths !== null ? paths : {}) as { desktop?: unknown; phone?: unknown }
    if (typeof desktop !== 'string' || !SERVED_ASSET.test(desktop) || (phone !== undefined && (typeof phone !== 'string' || !SERVED_ASSET.test(phone)))) {
      return { status: 400, body: { problem: 'the picture it replaces is not one this site serves' } }
    }
    const [wide, narrow] = await Promise.all([measured(desktop, request), typeof phone === 'string' ? measured(phone, request) : undefined])
    if (!wide) return { status: 400, body: { problem: `the picture it replaces, ${desktop}, could not be read` } }
    const widths = [...(narrow && typeof phone === 'string' ? [{ width: narrow.width, path: phone }] : []), { width: wide.width, path: desktop }]
    original = { picture: { path: desktop, widths }, measure: desktop }
  } else {
    return { status: 400, body: { problem: `"${key}" is not a picture the dashboard changes` } }
  }
  const size = await measured(original.measure, request)
  if (!size) return { status: 503, body: { problem: `the picture it replaces, ${original.measure}, could not be read` } }
  const made = await makePicture(new Uint8Array(Buffer.from(image, 'base64')), { picture: { path: original.picture.path, widths: [...original.picture.widths] }, size }, store)
  return made.ok ? { status: 200, body: { picture: made.picture } } : { status: 400, body: { problem: made.problem, ...(made.check ? { check: made.check } : {}) } }
}

// The visits already read, kept while this server runs: each look at the insights reads only what arrived since.
const remembered = visitMemory()

// A named POST export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function POST(request: Request): Promise<Response> {
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'
  // Never stored by a browser or a cache in between.
  const headers = { 'cache-control': 'no-store' }

  if (!atTheEditVersion(request.headers.get('host'), process.env['EDIT_HOST'])) {
    return new Response('Not found', { status: 404, headers })
  }
  if (!token) {
    return Response.json({ problem: 'the deployment is missing BLOB_READ_WRITE_TOKEN' }, { status: 503, headers })
  }

  const text = await request.text()
  const bytes = new TextEncoder().encode(text).length
  // A picture is sent as base64, a third larger than the picture itself; anything else stays small.
  if (bytes > Math.ceil((MOST_UPLOAD_BYTES * 4) / 3) + 64 * 1024) return Response.json({ problem: 'too large' }, { status: 413, headers })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return Response.json({ problem: 'not JSON' }, { status: 400, headers })
  }
  const asked = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  if (asked['action'] !== 'site-picture' && bytes > 1024 * 1024) return Response.json({ problem: 'too large' }, { status: 413, headers })
  // Asks to write over the pointer the map reads, which Vercel now refuses otherwise (src/overwriting-fetch.ts).
  const store = blobContentStore({ token, access }, { fetch: overwritingFetch })
  const password = request.headers.get('x-edit-password')

  if (asked['action'] === 'site-picture') {
    // The engine's own door first: the same password, the same wait after a wrong one, shut the same way.
    const door = await editAction({ password, body: { action: 'versions' } }, { password: process.env['EDIT_PASSWORD'], project, store })
    if (door.status !== 200) return Response.json(door.body, { status: door.status, headers })
    const made = await sitePicture(asked, request, store)
    return Response.json(made.body, { status: made.status, headers })
  }

  /*
   * A publish: this project's own pictures and the 360° views' names are taken
   * out of what the engine's server checks (it would refuse them) and laid back
   * into the layer it writes, once they are checked as the map will read them.
   */
  let site: Record<string, unknown> = {}
  let siteTexts: Record<string, unknown> = {}
  if (asked['action'] === 'publish') {
    const others = Object.fromEntries(Object.entries(asked).filter(([name]) => name !== 'pictures' && name !== 'texts'))
    const pictures = Object.entries(typeof asked['pictures'] === 'object' && asked['pictures'] !== null ? (asked['pictures'] as Record<string, unknown>) : {})
    site = Object.fromEntries(pictures.filter(([key]) => isSitePicture(key)))
    const rest = Object.fromEntries(pictures.filter(([key]) => !isSitePicture(key)))
    if (!contentLayerSchema.safeParse({ v: 1, publishedAt: new Date().toISOString(), texts: {}, pictures: site }).success) {
      return Response.json({ problem: 'a replaced picture is not one this server made' }, { status: 400, headers })
    }
    // A 360° view's name: in every language the project speaks, and in no other, none of them empty.
    const texts = Object.entries(typeof asked['texts'] === 'object' && asked['texts'] !== null ? (asked['texts'] as Record<string, unknown>) : {})
    siteTexts = Object.fromEntries(texts.filter(([key]) => SITE_TEXTS.has(key)))
    const languages = Object.keys(project.catalogues)
    const faults = Object.entries(siteTexts).filter(([, byLanguage]) => {
      const given = typeof byLanguage === 'object' && byLanguage !== null ? Object.entries(byLanguage as Record<string, unknown>) : []
      return given.length !== languages.length || given.some(([tag, text]) => !languages.includes(tag) || typeof text !== 'string' || text.trim() === '')
    })
    if (faults.length > 0 || !contentLayerSchema.safeParse({ v: 1, publishedAt: new Date().toISOString(), texts: siteTexts }).success) {
      return Response.json({ problem: `a 360° view's name needs every language: ${faults.map(([key]) => key).join(', ')}` }, { status: 400, headers })
    }
    const restTexts = Object.fromEntries(texts.filter(([key]) => !SITE_TEXTS.has(key)))
    body = { ...others, texts: restTexts, ...(Object.keys(rest).length > 0 ? { pictures: rest } : {}) }
  }
  type Layer = Parameters<typeof store.publish>[0]
  const writing =
    Object.keys(site).length > 0 || Object.keys(siteTexts).length > 0
      ? {
          ...store,
          publish: (layer: Layer) =>
            store.publish({
              ...layer,
              texts: { ...layer.texts, ...(siteTexts as Layer['texts']) },
              ...(Object.keys(site).length > 0 ? { pictures: { ...(layer.pictures ?? {}), ...(site as NonNullable<Layer['pictures']>) } } : {}),
            }),
        }
      : store

  const translator = chatModelFromSettings(process.env)
  const answer = await editAction(
    { password, body },
    {
      password: process.env['EDIT_PASSWORD'],
      project,
      store: writing,
      ...(translator.ok ? { text: translator.text } : {}),
      // A card's picture as this deployment serves it, to measure a replacement against (2026-10-19).
      asset: async (path) => {
        const response = await fetch(new URL('/' + path, request.url)).catch(() => undefined)
        return response?.ok ? new Uint8Array(await response.arrayBuffer()) : undefined
      },
      // The dashboard's figures, for the developer's Insights (2026-10-19): today worked out now, as the dashboard does.
      insights: {
        summaries: blobSummaryStore({ token, access }, { fetch }),
        live: () =>
          summariseLive({
            visits: blobVisitArchive({ token, access }, { fetch }, remembered),
            history: blobSnapshotArchive({ token, access }, { fetch }),
            summaries: blobSummaryStore({ token, access }, { fetch }),
          }),
        // The brokers' names, so the insights rank visits by broker as the dashboard does (2026-10-20).
        brokers: brokerList,
      },
    },
  )

  return Response.json(answer.body, { status: answer.status, headers })
}
