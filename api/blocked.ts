import { googleAccessToken } from 'map-engine/api/google-access-token'

/**
 * The flats the sales sheet marks Blocked (the user, 2026-12-06: "the blocked units
 * don't show" — the engine is not to be changed now).
 *
 * The engine's sales data knows three statuses, so its refresh job
 * (api/refresh-availability.ts) publishes a Blocked flat as Reserved. This reads the
 * same sheet, with the same read-only account, and answers only the codes of the
 * flats it marks Blocked, so the map can show them as Blocked (src/ui/sales-now.ts).
 * Nothing else of the sheet leaves here.
 *
 * Answered from the edge's copy for a minute at a time, so the sheet is read about
 * once a minute however many visit; an edit in the sheet shows within that minute.
 *
 * What the deployment needs is what the refresh job already has, server-side only:
 * `SALES_SHEET_ID`, `SALES_SHEET_RANGE` and `GOOGLE_SERVICE_ACCOUNT`.
 *
 * Remove this, and its reader, once the engine knows Blocked.
 */
const BLOCKED = 'blocked'

// A named GET export, so Vercel runs it as a Web handler; any other method gets Vercel's own 405.
export async function GET(): Promise<Response> {
  const spreadsheetId = process.env['SALES_SHEET_ID']
  const range = process.env['SALES_SHEET_RANGE']
  const account = process.env['GOOGLE_SERVICE_ACCOUNT']
  // Not set up, or the sheet unread: no answer, which the map takes as nothing known, never as none blocked.
  const unknown = () => new Response(null, { status: 204, headers: { 'cache-control': 'public, max-age=30, s-maxage=30' } })
  if (!spreadsheetId || !range || !account) return unknown()

  const { token } = await googleAccessToken(account, { fetch })
  if (!token) return unknown()
  const answer = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    { headers: { authorization: `Bearer ${token}` } },
  )
  if (!answer.ok) return unknown()
  const { values } = (await answer.json()) as { values?: unknown[][] }
  const [head, ...rows] = values ?? []
  // Read by heading, never by position, as the refresh job reads it.
  const at = (name: string) => (head ?? []).findIndex((cell) => String(cell).trim().toLowerCase() === name)
  const code = at('code')
  const status = at('status')
  if (code < 0 || status < 0) return unknown()

  const codes = [
    ...new Set(
      rows
        .filter((row) => String(row[status] ?? '').trim().toLowerCase() === BLOCKED)
        .map((row) => String(row[code] ?? '').trim())
        .filter(Boolean),
    ),
  ]
  return Response.json({ codes }, { headers: { 'cache-control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' } })
}
