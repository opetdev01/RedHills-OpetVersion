import { asProjectData } from 'map-engine/api/chat'
import { leadSettings, leadStoreDays } from 'map-engine/api/serve-leads'
import { callServers, meetingsResponse, storeDays } from 'map-engine/api/serve-meetings'
import { blobCallStore } from 'map-engine/adapters/blob-call-store'
import { blobLeadStore } from 'map-engine/adapters/blob-lead-store'
import { blobMeetingStore } from 'map-engine/adapters/blob-meeting-store'
import { webhookAlert } from 'map-engine/adapters/webhook-alert'
import brokers from '../project/data/brokers.json' with { type: 'json' }
import held from '../project/data/leads.json' with { type: 'json' }
import { redHillsMap } from '../project/index.ts'

/**
 * Meetings with the sales team: the free times, a booking, a visitor's look at
 * their own, and the team's list. The hours are `presentation.meetings`.
 * A visitor who books by a broker’s link is that broker’s client once the team confirms it, at /leads.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `BLOB_READ_WRITE_TOKEN` | the project's store, which must be a private one: it holds names and phone numbers |
 * | `MEETINGS_PASSWORD` | the sales team's, at least 16 characters. Unset or shorter, their page is shut |
 * | `DASHBOARD_HOST` | the dashboard's own address: the team's page is there, at /meetings. Unset, it answers nowhere |
 * | `CALL_RELAY_URLS`, `CALL_RELAY_USERNAME`, `CALL_RELAY_CREDENTIAL` | optional: a paid relay (TURN) for video calls, its `turn:` addresses separated by commas. Unset, a call does not connect from the few networks that let no browser be reached directly |
 * | `MEETINGS_WEBHOOK_URL` | optional: the chat told of each booking, its time only, never who. Unset, the team sees it on their page alone |
 *
 * Anyone can book, as anyone can write a form: give /api/meetings a limit in
 * Vercel's Firewall (30 requests a minute from one address is plenty).
 */
async function answer(request: Request): Promise<Response> {
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  const alertUrl = process.env['MEETINGS_WEBHOOK_URL']
  const headers = { 'cache-control': 'no-store' }

  if (!token) return Response.json({ reason: 'store', problem: 'the deployment is missing BLOB_READ_WRITE_TOKEN' }, { status: 503, headers })
  // A public store's files are read by anyone who learns their address: no place for a visitor's phone.
  if (process.env['BLOB_ACCESS'] === 'public') return Response.json({ reason: 'store', problem: 'meetings need a private blob store' }, { status: 503, headers })

  const settings = asProjectData(redHillsMap).presentation.meetings
  const holds = leadSettings(held)
  return meetingsResponse(request, {
    settings,
    store: blobMeetingStore({ token, days: storeDays(settings) }, { fetch }),
    calls: blobCallStore({ token }, { fetch }),
    callServers: callServers({ urls: process.env['CALL_RELAY_URLS'], username: process.env['CALL_RELAY_USERNAME'], credential: process.env['CALL_RELAY_CREDENTIAL'] }),
    password: process.env['MEETINGS_PASSWORD'],
    host: process.env['DASHBOARD_HOST'],
    brokers,
    leads: { store: blobLeadStore({ token, days: leadStoreDays(holds) }, { fetch }), settings: holds },
    ...(alertUrl ? { alert: webhookAlert({ url: alertUrl, project: 'Red Hills' }, { fetch }) } : {}),
  })
}

// Named exports, so Vercel runs them as Web handlers; any other method gets Vercel's own 405.
export const GET = answer
export const POST = answer
