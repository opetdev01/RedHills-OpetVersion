/**
 * The films played backwards are drawn on the page's own clock (the user,
 * 2026-11-29: "lesa reverse bta3 el vedios msh sh3'al", on the build here while
 * the live site's turned back).
 *
 * The engine plays a film backwards by playing it forwards, out of sight, and
 * drawing the matching picture from the other end on a canvas at each picture
 * the hidden film shows (`requestVideoFrameCallback`, the engine's
 * viewer/backwards.ts). A browser need not tell a film it is not showing when
 * a picture is shown, and on a first turn back it told once and never again:
 * the canvas kept one picture for the whole turn. The same turn played once
 * forwards first turned back smoothly.
 *
 * So for the films' own elements only (`.cliplayer__film`), that call is
 * answered at every frame the page draws in which the film has moved on, with
 * where the film has got to: what the engine reads (`mediaTime`). Every other
 * video keeps the browser's own. A stopgap: the engine bug is written up for
 * the engine; when it is fixed there, delete this file and its start in
 * src/main.tsx.
 */

type Callback = (now: number, metadata: VideoFrameCallbackMetadata) => void

const FILM = 'cliplayer__film'

export function startFilmClock() {
  const video = HTMLVideoElement.prototype
  if (!('requestVideoFrameCallback' in video)) return
  const ask = video.requestVideoFrameCallback
  const cancel = video.cancelVideoFrameCallback
  /** Ours are negative, so they never meet the browser's own. */
  const waiting = new Map<number, number>()
  let next = 1

  video.requestVideoFrameCallback = function (this: HTMLVideoElement, callback: Callback): number {
    if (!this.classList.contains(FILM)) return ask.call(this, callback)
    const id = -next++
    const from = this.currentTime
    const tick = (now: number) => {
      if (!waiting.has(id)) return
      // Not yet moved on: look again at the next frame.
      if (this.currentTime === from && !this.ended) {
        waiting.set(id, requestAnimationFrame(tick))
        return
      }
      waiting.delete(id)
      callback(now, {
        mediaTime: this.currentTime,
        presentationTime: now,
        expectedDisplayTime: now,
        presentedFrames: 0,
        width: this.videoWidth,
        height: this.videoHeight,
      })
    }
    waiting.set(id, requestAnimationFrame(tick))
    return id
  }

  video.cancelVideoFrameCallback = function (this: HTMLVideoElement, id: number): void {
    if (id >= 0) return cancel.call(this, id)
    const frame = waiting.get(id)
    if (frame !== undefined) cancelAnimationFrame(frame)
    waiting.delete(id)
  }
}
