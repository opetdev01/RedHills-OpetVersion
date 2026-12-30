import './MeetAction.css'

/**
 * "Book a meeting" on a building's card and on its page (2026-12-29): the engine's
 * booking window, opened about this building. Its words are the engine's own, handed
 * down with `onMeet`; both are given only where the project takes meetings.
 */
export function MeetAction({ label, onMeet }: { label: string; onMeet: () => void }) {
  return (
    <button type="button" className="unit-card__action unit-card__action--meet" aria-haspopup="dialog" onClick={onMeet}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4.5 6.5h15v13h-15zM4.5 10.5h15M8.5 4v4.5M15.5 4v4.5" />
      </svg>
      <span className="unit-card__action-words">{label}</span>
    </button>
  )
}
