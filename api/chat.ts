import { answerChat, asProjectData, MOST_BYTES } from 'map-engine/api/chat'
import { chatModelFromSettings } from 'map-engine/api/chat-settings'
import { withPublished } from 'map-engine/api/serve-content'
import { blobContentStore } from 'map-engine/adapters/blob-content-store'
import { blobSnapshotStore } from 'map-engine/adapters/blob-snapshot-store'
import { redHillsMap } from '../project/index.ts'

/**
 * The chat on the map: a visitor's question in, what to say and where to move
 * the map out.
 *
 * Answers only from what this map holds — its own words and checked figures —
 * and what is for sale only while the map would show it. Nothing a visitor
 * types is kept.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `CHAT_PROVIDER` | `anthropic` or `openai-compatible`. Unset: `anthropic` |
 * | `CHAT_API_KEY` | **this client's own** key for that provider — never one shared between projects. `ANTHROPIC_API_KEY` still works for Claude |
 * | `CHAT_BASE_URL` | `openai-compatible` only: the provider's address, e.g. `https://api.z.ai/api/paas/v4` for GLM |
 * | `CHAT_MODEL` | the provider's name for the model. Required for `openai-compatible`; Claude Opus 5.5 when unset for Claude |
 * | `AVAILABILITY_SNAPSHOT_URL` | optional: where the refresh job publishes what is for sale |
 *
 * Without them it answers that it is not configured, logs which setting is
 * missing or inconsistent (never a key), and the map's chat shows its own
 * words for that. Run `npm run chat-check` with the same settings before
 * switching provider or model.
 */
const project = asProjectData(redHillsMap)

/* The developer's published edits laid over it (2026-10-18), so the guide names things as the map now does. Read at most once a minute. */
const token = process.env['BLOB_READ_WRITE_TOKEN']
const published = withPublished(token ? blobContentStore({ token, access: process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private' }, { fetch }) : undefined)

const unavailable = (status: number) => Response.json({ kind: 'unavailable' }, { status })

/* The snapshot store's key, for a private store (the default); a public one needs none. */
const storeKey = () =>
  process.env['BLOB_ACCESS'] === 'public'
    ? { access: 'public' as const }
    : { access: 'private' as const, writeToken: process.env['BLOB_READ_WRITE_TOKEN'] ?? '' }

// A named POST export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function POST(request: Request): Promise<Response> {
  const chosen = chatModelFromSettings(process.env)
  const snapshotUrl = process.env['AVAILABILITY_SNAPSHOT_URL']

  if (!chosen.ok) {
    console.warn(`chat: ${chosen.problems.join('; ')}`)
    return unavailable(503)
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).length > MOST_BYTES) return unavailable(413)

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return unavailable(400)
  }

  const answered = await answerChat(body, {
    model: chosen.model,
    project: await published(project),
    ...(snapshotUrl
      ? {
          // With the store's key, so a private store answers too (2026-10-14).
          snapshot: () => blobSnapshotStore({ url: snapshotUrl, key: 'availability.json', ...storeKey() }, { fetch }).read(),
        }
      : {}),
  })

  // For the deployment's logs. Never the visitor's words: only what went wrong.
  if (answered.problem) console.warn(`chat: ${answered.problem}`)

  return answered.reply ? Response.json(answered.reply, { status: answered.status }) : unavailable(answered.status)
}
