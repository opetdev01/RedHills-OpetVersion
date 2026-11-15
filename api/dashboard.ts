import { dashboardData } from 'map-engine/api/dashboard-data'
import { atTheDashboard } from 'map-engine/api/dashboard-host'
import { summariseLive } from 'map-engine/api/summarise-days'
import { blobSnapshotArchive } from 'map-engine/adapters/blob-snapshot-store'
import { blobSummaryStore, blobVisitArchive, visitMemory } from 'map-engine/adapters/blob-visit-store'
import brokerList from '../project/data/brokers.json' with { type: 'json' }

/**
 * The day summaries for the dashboard, to whoever has the password.
 *
 * The dashboard page sends what was typed in the `x-dashboard-password`
 * header, and asks for a range with `?from=YYYY-MM-DD&to=YYYY-MM-DD` (the
 * last thirty days when it asks for none). A wrong password waits a second.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `DASHBOARD_PASSWORD` | the one password the client and sales team share, at least 16 characters. Unset or shorter, the dashboard is shut |
 * | `DASHBOARD_HOST` | the dashboard's own address. At any other, or unset, this answers 404 |
 * | `BLOB_READ_WRITE_TOKEN` | the blob store, shared with the other jobs |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 */

// The visits already read, kept while this server runs: each ask reads only what arrived since.
const remembered = visitMemory()

// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(request: Request): Promise<Response> {
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  // As the store was made — its token does not say. Private unless told otherwise.
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'
  // Never stored by a browser or a cache in between: these are a client's figures.
  const headers = { 'cache-control': 'no-store' }

  // At the dashboard's own address only, whatever path brought the request here:
  // the middleware guards the paths it lists, and this guards the figures.
  if (!atTheDashboard(request.headers.get('host'), process.env['DASHBOARD_HOST'])) {
    return new Response('Not found', { status: 404, headers })
  }

  if (!token) {
    return Response.json({ problem: 'the deployment is missing BLOB_READ_WRITE_TOKEN' }, { status: 503, headers })
  }

  const range = new URL(request.url).searchParams
  const answer = await dashboardData(
    {
      password: request.headers.get('x-dashboard-password'),
      from: range.get('from'),
      to: range.get('to'),
    },
    {
      password: process.env['DASHBOARD_PASSWORD'],
      summaries: blobSummaryStore({ token, access }, { fetch }),
      // Today, and yesterday until the night has summed it up, worked out from the raw visits now.
      live: () =>
        summariseLive({
          visits: blobVisitArchive({ token, access }, { fetch }, remembered),
          history: blobSnapshotArchive({ token, access }, { fetch }),
          summaries: blobSummaryStore({ token, access }, { fetch }),
        }),
    },
  )

  // The brokers' names with the figures, to whoever has the password (2026-10-18): the map never carries them.
  return Response.json(answer.status === 200 ? { ...answer.body, brokers: brokerList } : answer.body, { status: answer.status, headers })
}
