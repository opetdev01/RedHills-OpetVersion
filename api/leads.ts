import { leadSettings, leadsResponse, leadStoreDays } from 'map-engine/api/serve-leads'
import { blobLeadStore } from 'map-engine/adapters/blob-lead-store'
import brokers from '../project/data/brokers.json' with { type: 'json' }
import held from '../project/data/leads.json' with { type: 'json' }

/**
 * Which broker has which client, for the sales team alone. The first broker
 * whose CIL (the client's registration) is closed has the client for the days
 * in `project/data/leads.json`; another who claims them meanwhile is refused,
 * and the claim written down.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `BLOB_READ_WRITE_TOKEN` | the project's store, which must be a private one: it holds names and phone numbers |
 * | `LEADS_PASSWORD` | the sales team's, at least 16 characters. Unset or shorter, the page is shut |
 * | `DASHBOARD_HOST` | the dashboard's own address: the page is there, at /leads. Unset, it answers nowhere |
 */
export async function POST(request: Request): Promise<Response> {
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  const headers = { 'cache-control': 'no-store' }

  if (!token) return Response.json({ reason: 'store', problem: 'the deployment is missing BLOB_READ_WRITE_TOKEN' }, { status: 503, headers })
  // A public store's files are read by anyone who learns their address: no place for a client's phone.
  if (process.env['BLOB_ACCESS'] === 'public') return Response.json({ reason: 'store', problem: 'the brokers’ clients need a private blob store' }, { status: 503, headers })

  const settings = leadSettings(held)
  return leadsResponse(request, {
    settings,
    store: blobLeadStore({ token, days: leadStoreDays(settings) }, { fetch }),
    brokers,
    password: process.env['LEADS_PASSWORD'],
    host: process.env['DASHBOARD_HOST'],
  })
}
