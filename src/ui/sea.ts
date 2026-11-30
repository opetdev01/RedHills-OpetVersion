/**
 * The sea under the visitor's finger (Nour, 2026-11-09): every press on a
 * button sends out water rings from the point pressed and, when sound is on,
 * makes a soft water drop.
 *
 * One listener on the document, so no component has to know about it. The
 * drop is synthesised in the browser rather than shipped as a file: a short
 * tone that rises quickly and dies away, which is how a drop sounds.
 */

let audio: AudioContext | undefined

const PHONE = window.matchMedia('(max-width: 40rem)')

/** Sound is on when the map's own sound control says so. */
const soundIsOn = () => document.querySelector('.sound-toggle')?.getAttribute('aria-pressed') === 'true'

function drop() {
  const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Context) return
  audio ??= new Context()
  if (audio.state === 'suspended') void audio.resume()

  const now = audio.currentTime
  const tone = audio.createOscillator()
  const level = audio.createGain()
  tone.type = 'sine'
  // The "plip": a quick rise in pitch.
  tone.frequency.setValueAtTime(420, now)
  tone.frequency.exponentialRampToValueAtTime(1350, now + 0.07)
  level.gain.setValueAtTime(0.0001, now)
  level.gain.exponentialRampToValueAtTime(0.16, now + 0.008)
  level.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
  tone.connect(level).connect(audio.destination)
  tone.start(now)
  tone.stop(now + 0.25)
}

function rings(x: number, y: number) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const ripple = document.createElement('span')
  ripple.className = 'rh-ripple'
  ripple.style.left = `${x}px`
  ripple.style.top = `${y}px`
  document.body.append(ripple)
  window.setTimeout(() => ripple.remove(), 1000)
}

export function startSea() {
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!(event.target instanceof Element)) return
      const pressed = event.target.closest('button, a, [role="button"]')
      if (!pressed || pressed.matches(':disabled')) return
      rings(event.clientX, event.clientY)
      // The sound control itself stays quiet: pressing it is turning sound on or off.
      // No drop on a phone (Nour, 2026-11-30: it felt like a game); the web keeps it (the user: phone changes on phones only).
      if (soundIsOn() && !PHONE.matches && !pressed.matches('.sound-toggle')) drop()
    },
    { capture: true, passive: true },
  )
}
