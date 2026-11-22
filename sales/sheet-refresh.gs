/**
 * Shows each edit of this sales sheet on the map within a minute or two.
 *
 * Set up once (see STARTING-A-PROJECT.md, "A sheet edit shows at once"):
 * 1. In this sheet: Extensions > Apps Script, and paste this file in.
 * 2. Project Settings > Script properties: add
 *      MAP_REFRESH_URL       https://<the map's address>/api/refresh-availability
 *      SHEET_REFRESH_SECRET  the same secret as the map's deployment holds
 * 3. Triggers > Add trigger: refreshTheMap, from spreadsheet, On edit.
 *    Add a second the same way, On change (pasted rows, added or deleted rows).
 * 4. Run refreshTheMap once by hand, and allow it to connect to an external service.
 */

/** How long the first edit waits, in seconds, so a burst of edits is one refresh. */
var WAIT_SECONDS = 15

function refreshTheMap() {
  var cache = CacheService.getScriptCache()
  // Another edit is already waiting: it will read this one too.
  if (cache.get('refresh-waiting')) return
  cache.put('refresh-waiting', 'yes', WAIT_SECONDS + 30)
  Utilities.sleep(WAIT_SECONDS * 1000)
  cache.remove('refresh-waiting')

  var settings = PropertiesService.getScriptProperties()
  var address = settings.getProperty('MAP_REFRESH_URL')
  var secret = settings.getProperty('SHEET_REFRESH_SECRET')
  if (!address || !secret) throw new Error('Set MAP_REFRESH_URL and SHEET_REFRESH_SECRET under Project Settings > Script properties.')

  var response = UrlFetchApp.fetch(address, { method: 'get', headers: { Authorization: 'Bearer ' + secret }, muteHttpExceptions: true })
  var status = response.getResponseCode()
  if (status === 401) throw new Error('The map refused the refresh: SHEET_REFRESH_SECRET is not the one its deployment holds.')
  if (status !== 200) throw new Error('The map could not refresh (' + status + '). The hourly refresh will try again.')
  // The job's own answer: whether it published, and every fault it found in the sheet.
  var result = JSON.parse(response.getContentText())
  if (!result.published) throw new Error('The map kept its last figures: ' + (result.problems || []).join('; '))
}
