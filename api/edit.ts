import { asProjectData } from 'map-engine/api/chat'
import { chatModelFromSettings } from 'map-engine/api/chat-settings'
import { editAction } from 'map-engine/api/edit-data'
import { atTheEditVersion } from 'map-engine/api/edit-host'
import { summariseLive } from 'map-engine/api/summarise-days'
import { blobContentStore } from 'map-engine/adapters/blob-content-store'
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
 */
const project = asProjectData(redHillsMap)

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
  if (new TextEncoder().encode(text).length > 1024 * 1024) return Response.json({ problem: 'too large' }, { status: 413, headers })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return Response.json({ problem: 'not JSON' }, { status: 400, headers })
  }

  const translator = chatModelFromSettings(process.env)
  const answer = await editAction(
    { password: request.headers.get('x-edit-password'), body },
    {
      password: process.env['EDIT_PASSWORD'],
      project,
      store: blobContentStore({ token, access }, { fetch }),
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
