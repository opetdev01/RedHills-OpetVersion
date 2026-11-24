import { refreshAvailability } from 'map-engine/api/refresh-availability'
import { fromTheScheduler, notTheScheduler } from 'map-engine/api/cron-secret'
import { googleAccessToken } from 'map-engine/api/google-access-token'
import { googleSheetHomesSource } from 'map-engine/adapters/google-sheet-availability'
import { blobSnapshotHistory, blobSnapshotStore } from 'map-engine/adapters/blob-snapshot-store'
import { webhookAlert } from 'map-engine/adapters/webhook-alert'
import config from '../map.config.ts'
import floorPlans from '../project/data/floor-plans.json' with { type: 'json' }

/**
 * Refresh what is still for sale, hourly.
 *
 * Scheduled by the `crons` entry in `vercel.json`. Reads the sales sheet,
 * checks it against the mapping in `map.config.ts`, and publishes a snapshot —
 * or publishes nothing and sends an alert naming every fault.
 *
 * **It never half-publishes.** Any fault leaves yesterday's snapshot exactly
 * where it is, and the map stops believing that snapshot by itself once it
 * passes the staleness horizon your presentation declares.
 *
 * What the deployment needs, all server-side and never in the browser:
 *
 * | Variable | What |
 * | --- | --- |
 * | `SALES_SHEET_ID` | the spreadsheet the sales team keeps |
 * | `SALES_SHEET_RANGE` | the tab and columns, e.g. `Inventory!A1:D` |
 * | `GOOGLE_SERVICE_ACCOUNT` | the service account JSON, read-only on sheets |
 * | `BLOB_READ_WRITE_TOKEN` | write access to the snapshot store |
 * | `BLOB_ACCESS` | `private` (left unset) or `public`: as the store was made |
 * | `AVAILABILITY_SNAPSHOT_URL` | where the map reads the snapshot from |
 * | `ALERT_WEBHOOK_URL` | where a failure is reported |
 * | `CRON_SECRET` | a long random secret; Vercel's scheduler sends it, and nothing else runs the job |
 * | `SHEET_REFRESH_SECRET` | optional (2026-11-19): another long random secret, the one the sales sheet's script sends when a row is edited, so the map shows it at once — apart from `CRON_SECRET`, so it can be changed on its own |
 *
 * The service account needs read access to the sheet — share it with the
 * account's email address, as you would with a colleague.
 */
// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(request: Request): Promise<Response> {
  // Only the scheduler, or the sales sheet's script with its own secret, runs this: anybody else is refused, and told nothing.
  if (!fromTheScheduler(request, process.env['CRON_SECRET']) && !fromTheScheduler(request, process.env['SHEET_REFRESH_SECRET'])) return notTheScheduler()
  const spreadsheetId = process.env['SALES_SHEET_ID']
  const range = process.env['SALES_SHEET_RANGE']
  const serviceAccountJson = process.env['GOOGLE_SERVICE_ACCOUNT']
  const writeToken = process.env['BLOB_READ_WRITE_TOKEN']
  const snapshotUrl = process.env['AVAILABILITY_SNAPSHOT_URL']
  const alertUrl = process.env['ALERT_WEBHOOK_URL']
  // As the store was made — its token does not say. Private unless told otherwise.
  const access = process.env['BLOB_ACCESS'] === 'public' ? 'public' : 'private'

  const missing = Object.entries({
    SALES_SHEET_ID: spreadsheetId,
    SALES_SHEET_RANGE: range,
    GOOGLE_SERVICE_ACCOUNT: serviceAccountJson,
    BLOB_READ_WRITE_TOKEN: writeToken,
    AVAILABILITY_SNAPSHOT_URL: snapshotUrl,
    ALERT_WEBHOOK_URL: alertUrl,
  })
    .filter(([, value]) => !value)
    .map(([name]) => name)

  /*
   * Not configured is not a failure, and is not a success either.
   *
   * Reported plainly so a scheduled run says what it did rather than looking
   * like a refresh that worked.
   */
  if (!config.availability || missing.length > 0) {
    return Response.json(
      {
        refreshed: false,
        why: !config.availability
          ? 'map.config.ts declares no availability mapping, so there is nothing to refresh'
          : `the deployment is missing ${missing.join(', ')}`,
      },
      { status: 200 },
    )
  }

  /*
   * Where the figures come from. This is the only line that names a sales
   * system — a project on a different one builds a different source here, and
   * everything below is unchanged.
   */
  const source = googleSheetHomesSource(
    {
      where: { spreadsheetId: spreadsheetId as string, range: range as string },
      /*
       * One row per flat (2026-11-24), as scripts/write-sales-sheet.mjs lays it
       * out from the client's inventory: read by heading, never by position.
       * A duplex has a row on each floor it is drawn on. The code is both the
       * flat's name and how it is found on its floor's plan.
       */
      columns: { building: 'Building', floor: 'Floor', flat: 'Code', home: 'Code', status: 'Status' },
      /*
       * The inventory's own words. "Blocked" (held back from sale) is shown as
       * reserved: not for sale, and not sold. A word nobody listed stops the run.
       */
      statuses: { available: ['Available'], reserved: ['Reserved', 'Blocked'], sold: ['Sold'] },
    },
    {
      fetch,
      accessToken: () => googleAccessToken(serviceAccountJson as string, { fetch }),
    },
  )

  const result = await refreshAvailability(
    {
      source,
      mapping: config.availability.buildings,
      // Each sales row is matched to a flat on the floor plans, by its building, floor and code.
      floorPlans,
      prices: config.availability.prices !== 'hidden',
    },
    {
      store: blobSnapshotStore(
        { url: snapshotUrl as string, key: 'availability.json', writeToken: writeToken as string, access },
        { fetch },
      ),
      alert: webhookAlert({ url: alertUrl as string, project: 'red-hills-map' }, { fetch }),
      // A dated copy whenever the figures change, for the sales dashboard.
      history: blobSnapshotHistory({ writeToken: writeToken as string, access }, { fetch }),
    },
  )

  // 200 either way: the cron is not the thing that needs to know, the alert is,
  // and a retrying scheduler would only read the same broken sheet again.
  return Response.json(result, { status: 200 })
}
