import { summariseDays } from 'map-engine/api/summarise-days'
import { fromTheScheduler, notTheScheduler } from 'map-engine/api/cron-secret'
import { blobSnapshotArchive } from 'map-engine/adapters/blob-snapshot-store'
import { blobSummaryStore, blobVisitArchive } from 'map-engine/adapters/blob-visit-store'
import { webhookAlert } from 'map-engine/adapters/webhook-alert'

/**
 * Sum up each finished day for the dashboard, once a night.
 *
 * Scheduled by the `crons` entry in `vercel.json`. Reads the day's visit
 * batches and sales copies from the blob store and writes one summary per day
 * under `summaries/`. Any of the last seven days without one is made too, so
 * a night it did not run is caught up the next.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `BLOB_READ_WRITE_TOKEN` | the blob store, shared with the other jobs |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 * | `ALERT_WEBHOOK_URL` | where a failure is reported |
 * | `CRON_SECRET` | a long random secret; Vercel's scheduler sends it, and nothing else runs the job |
 */
// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(request: Request): Promise<Response> {
  // Only the scheduler runs this: anybody else is refused, and told nothing.
  if (!fromTheScheduler(request, process.env['CRON_SECRET'])) return notTheScheduler()
  const token = process.env['BLOB_READ_WRITE_TOKEN']
  const alertUrl = process.env['ALERT_WEBHOOK_URL']
  // As the store was made — its token does not say. Private unless told otherwise.
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'

  const missing = Object.entries({ BLOB_READ_WRITE_TOKEN: token, ALERT_WEBHOOK_URL: alertUrl })
    .filter(([, value]) => !value)
    .map(([name]) => name)

  if (missing.length > 0) {
    return Response.json({ made: [], why: `the deployment is missing ${missing.join(', ')}` }, { status: 200 })
  }

  const result = await summariseDays({
    visits: blobVisitArchive({ token: token as string, access }, { fetch }),
    history: blobSnapshotArchive({ token: token as string, access }, { fetch }),
    summaries: blobSummaryStore({ token: token as string, access }, { fetch }),
    alert: webhookAlert({ url: alertUrl as string, project: 'red-hills-map' }, { fetch }),
  })

  return Response.json(result, { status: 200 })
}
