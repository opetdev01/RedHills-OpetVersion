# Red Hills: the project's helpers that do the engine's work

For the engine owner (2026-12-02, engine 2bbbf6c). Each helper lives in `src/ui/` and is
started from `src/main.tsx`. All of them run on one shared page watch
(`src/ui/page-watch.ts`): a helper runs only while its own part is on the page, at most
once a frame, all reading first and then all writing. "Phone" below means
`(max-width: 40rem)` (640 px) unless it says otherwise.

For each: **what** it does · **when** it acts · **numbers** and where they came from ·
**without it**, what goes wrong.

---

## The three asked for first

### `pan-bounds.ts`: zoomed in, the masterplan stays inside the view it opened on
- **What:** after every zoom or resize on the masterplan, sets the Leaflet map's
  `maxBounds` to the window's worth of picture at the opening zoom, round the picture's
  middle (read from the map while it stands at its opening view).
- **When:** the masterplan only (`KEPT = ['masterplan']`), every screen size, at any
  zoom above the opening one. At the opening zoom it only remembers the middle (the
  engine's `pan: 'locked'` holds the map there).
- **Numbers:** none typed. The middle and the window are read from the map.
- **Without it:** `pan: 'locked'` holds the opening zoom only. Once zoomed in, the
  visitor can drag to the top and bottom of the square renders, past the band the
  opening view shows (sand, sky, black edges on a wide screen). The client asked:
  "mahma 3mlt zoom afdl ma nafs el ratio bta3 el masterplan awl ma btft7".
- **Setting that would replace it:** `pan: { 'masterplan-1': 'framed' }`, holding a zoomed-in
  view inside the opening view's bounds.

### `badge-overlay.ts`: the buildings' status/heart badges drawn as plain HTML on a phone
- **What:** on a phone, draws each building badge again as a plain `<div>` in the same
  Leaflet pane, on the centre of the engine's badge box, raised to just under the roof
  edge (`--badge-edge`, from `label-lift.ts`). It copies the badge's words, its dot
  colour (read from the engine badge's `::before`) and the favourite heart
  (`data-rh-heart`). The engine's badge stays in place, unseen, and stays the source.
- **When:** phones only. It measures when badges come or go, and while the map moves or
  zooms. Nothing runs while the map is still.
- **Numbers:** `0.9` × the copy's own height is how far it is raised under the edge
  (design choice, Nour 2026-11-30). Everything else is read from the page.
- **Without it:** on iPhone Safari the engine's badge, an HTML block inside an SVG
  `foreignObject` that the map scales, is clipped to a white sliver or drawn huge
  (Nour's iPhone, 2026-11-30).
- **Setting that would replace it:** draw badges as positioned HTML (not inside a
  scaled `foreignObject`), at one screen size, at a stated point of the building.

### `badge-scale.ts`: every badge one height on the screen
- **What:** writes `--badge-k` on each badge box: how many screen pixels one pixel of
  the badge's own picture is (the smaller of width and height scales). The stylesheet
  then gives every badge one screen height (`--badge-h`, `UnitFilters.css`).
- **When:** the masterplan, every screen size, when badges come and while the map moves
  or zooms.
- **Numbers:** none typed; the scale is read from the badge's SVG `viewBox` and its box.
- **Without it:** the engine stretches each badge over the box the artwork drew for it.
  Those boxes differ with perspective, so badges came out of different sizes (Nour,
  2026-11-23: "make the buttons one size").
- **Setting that would replace it:** a badge at one screen size whatever its box.

---

## The masterplan and Location

### `label-lift.ts`: a building's name above its roof, its badge on its roof
- **What:** walks straight up from the engine's label point inside the building's
  hotspot shape to find the roof edge, and writes `--label-lift` and `--label-shift` on
  the name. It also writes `--badge-edge` (how far the badge's centre is under the roof).
- **When:** the masterplan, every size; when a name shows or a shape changes, and once
  the map settles after a move or zoom.
- **Numbers:** none typed; edges are read from the shapes with `isPointInFill`.
- **Without it:** the engine stands each name on a point inside the building, so names
  sit on the facades, and the badges float in the middle of the building (Nour,
  2026-11-23: "put it above the building", "on the roof").
- **Setting:** a label anchor at the building's top edge.

### `choose-nudge.ts`: a slight zoom to a chosen building, and a glide to the next
- **What:** from the opening view, half a zoom level in (×1.41) about the building's
  name point, ending inside the opening view. Once zoomed in, choosing another building
  glides the camera to it at the same zoom, inside the frame.
- **When:** the masterplan, every size.
- **Numbers:** `NUDGE = 0.5` zoom levels (the client: "zoom baset awy"), 0.6 s.
- **Without it:** `selection.zoomTo` sizes the building as a share of the view's shorter
  side, so on a wide screen the building is already that big and nothing moves; on a
  narrow one it zooms far.
- **Setting:** `selection.zoomTo: { by: 1.4 }` (a fixed step about the building), and
  "pan to a chosen building when already zoomed".

### `zoom-steps.ts`: the region's and masterplan's zoom in whole steps
- **What:** catches the zoom buttons, wheel, pinch, double tap and keys, and moves one
  whole step at a time (×1.5, ×2.25, ×3.4), settling on it.
- **When:** Location and the masterplan, every size.
- **Numbers:** `STEPS = 3`, `FACTOR = 1.5` (the three views the client marked on the
  region); Location opens one step in (`OPENING = { region: 1 }`).
- **Without it:** free zoom. **Note:** the engine now has `zoomSteps` (2026-11-18); this
  file predates it and should be replaced by it in the project. The one thing
  `zoomSteps` lacks is opening a frame at a step other than its whole picture (see
  `open-closer.ts`).

### `open-closer.ts`: Location opens one step closer, on the site
- **What:** on every arrival at Location, steps the map to its first stop about the
  middle of the site (the box `npm run layers` measured round the site outline).
- **When:** Location, every size, on arrival.
- **Numbers:** retries every 120 ms for up to 15 s while the map loads (timing only).
- **Without it:** the engine opens every frame on its whole picture (`homeView`); the
  site is small in the middle of a big region (the client: "default zooming for the
  basemap").
- **Setting:** an opening zoom step and centre per frame.

### `zoom-on-choose.ts`: the four places round the site zoom all the way in
- **What:** choosing Pharaonic Gate, Old Town, Arrival Piazza or New Marina zooms
  Location to its deepest stop about that place's dot.
- **When:** Location, every size.
- **Numbers:** the four place ids (the client's choice).
- **Without it:** the engine flies to a chosen building but not to a chosen place.
- **Setting:** `selection.zoomTo` for places, or a per-place zoom.

### `mark-scale.ts`: place marks that grow and shrink with the map
- **What:** writes `--mark-scale`, `--mark-fit`, `--pin-fit` and `--mark-dot` so the
  place marks and pins keep step with the roads as the map zooms; on a wide screen the
  chosen place's card is given back part of the shrink as the map zooms out.
- **When:** Location, every size; when the marks come and while the map moves or zooms.
- **Numbers:** `--mark-base`, `--mark-min`, `--mark-max`, `--place-card-h` are the
  stylesheet's, per screen width (Nour's sizes); `PILL_BOOST_SHARE = 0.6`,
  `PILL_BOOST_MAX = 1.6` (UI team, 2026-12-02).
- **Without it:** the engine draws each mark at one fixed size on a zoomable view while
  the roads grow and shrink: marks look huge zoomed out and tiny zoomed in.
- **Setting:** place marks scaled with the map, within a min and max.

### `road-thicken.ts`: the road at one width on the screen
- **What:** reads each road's drawing from its layer file and draws it again beside the
  engine's picture, under the same mask, with a non-scaling stroke; copies the engine's
  fading.
- **When:** Location, every size.
- **Numbers:** `--rh-road-width: 6px` (the stylesheet, UI team); `PEN_ROOM = 1.3`.
- **Without it:** a road layer is a picture that scales with the map: thick zoomed in,
  hair-thin zoomed out.
- **Setting:** a line layer whose stroke keeps one screen width.

### `site-hit.ts`: the site takes the pointer on its shape only
- **What:** adds two unseen shapes (the wordmark's letters and the site's outline, from
  their own SVGs) that take the pointer; the button's whole box does not.
- **When:** Location, wide screens (the stylesheet), on the site's button.
- **Numbers:** none.
- **Without it:** the whole box round the wordmark picture (including the empty room down
  to the site) takes hover and press, far from the site.
- **Setting:** a layer way whose hit area is its drawn shape.

---

## Films and the intro

### `intro-fade.ts` and `film-cut.ts`: from the intro to Location, softly
- **What:** at Start, lays the intro's last frame over the page and fades it (1.4 s)
  onto the bare base map, then the content comes in (1.8 s); `film-cut.ts` keeps the
  controls for it.
- **When:** once, at Start; skipped with reduced motion.
- **Numbers:** `BARE_MS = 1400`, `CONTENT_MS = 1800` (Nour, 2026-12-01); `CUT_AT = 0.6`.
- **Without it:** the engine removes the intro in one frame and plays the after-Start
  film; the visitor saw an empty map and then ours.
- **Setting:** an intro "way out" (fade to the bare map, then the content).

### `intro-play.ts`: the intro film on a phone that will not start it
- **What:** hides the phone's own play button and starts the film on the first touch.
- **When:** phones (iPhone in Low Power Mode).
- **Numbers:** none.
- **Without it:** a big play button over the intro (Nour's iPhone, 2026-11-30).

### `film-lock.ts`: no press reaches the map while a film plays
- **What:** swallows presses, keys, wheel and touch from the moment a turn film starts
  until 350 ms after it has gone.
- **When:** the masterplan turns, every size.
- **Numbers:** `SETTLE_MS = 350` (the engine's 200 ms fade off a film, and a breath).
- **Without it:** the engine skips a film at any tap, so the view jumped and the turn
  seemed not to play (the client, 2026-11-29).
- **Setting:** "films cannot be skipped" for transitions.

### `film-clock.ts`: films played backwards, drawn on the page's clock
- **What:** drives the backwards film's canvas from the page's own frames.
- **When:** the masterplan's reversed turns.
- **Numbers:** none.
- **Without it:** on a first turn back, `requestVideoFrameCallback` on the hidden film
  fired once and never again; the canvas held one picture for the whole turn.
- **Fix:** an engine bug (written up), not a setting.

---

## The floor plans

### `plan-flat-zoom.ts`: a pressed flat brings the plan to it
- **What:** from the whole plan, two mouse-wheel notches in about the flat; zoomed in, a
  glide to the next flat pressed. Done with synthetic wheel events (the only way in).
- **When:** the plans, every size.
- **Numbers:** `NOTCH = 100`, `NOTCHES = 2` (the client: "2 step of scrolling");
  a pair of ±60 wheel events per glide frame, assuming the engine's wheel rate 0.0015.
- **Without it:** pressing a flat leaves the plan where it is.
- **Setting:** let a project ask the plan to `focus` a flat (exposed), or "zoom to a
  chosen flat by N steps".

### `plan-label-spot.ts`: each flat's name in an empty spot of its flat
- **What:** reads the plan's picture once, and slides each label to where its box covers
  the fewest drawn lines, wholly inside its flat; where a named label would run over
  another, it shows its number alone.
- **When:** the plans, every size; when labels change, and once a zoom or drag stops.
- **Numbers:** `DARK = 200`, `SOLID = 40` (what counts as a drawn line), `OUTSIDE = 6`,
  `NEAR = 0.05` (weights), room 4 px, gap 3 px (design choices).
- **Without it:** the engine puts the label at the point deepest in the outline, on
  furniture and walls.
- **Setting:** label placement aware of the drawing, or a per-flat label point.

### `plan-status-word.ts`: every flat's name, and its status over it
- **What:** gives a label the engine drew as a number alone (`data-fit="dot"`) its name,
  and adds the status chip (Available, Reserved, Sold, Blocked) shown on hover.
- **When:** the plans, every size.
- **Without it:** some flats show only their number; no status on hover.
- **Setting:** "always show the name where it fits", a status chip on the label.

### `plan-fade.ts` and the plans' filter styles: only the filter's flats
- **What:** a white veil (60 %) over the whole plan with holes over the flats the filter
  keeps; the kept flats outlined; flats left out (type, area, or the project's
  availability filter) take no hover or press.
- **When:** the plans, every size, while a filter leaves any flat out.
- **Without it:** stairs and corridors stay bright; left-out flats still light on hover.
- **Setting:** a filter look (dim the rest, including the drawing), an availability
  filter in the plans' toolbar, and left-out flats taking no pointer.

### `plan-still.ts`: the plans' zoom by the wheel only, on a wide screen
- **What:** catches the + − 0 keys and a two-finger pinch on the plan on a wide screen.
- **When:** the plans, wide screens.
- **Without it:** keyboard and pinch zoom (the client asked for the wheel only).
- **Setting:** which inputs zoom the plan.

### `plan-layout.ts`, `sheet-drag.ts`, `plans-tour-button.ts`, `scroll-hint.ts`, `one-card.ts`
Layout and phone behaviour of the project's own design (the left column on a wide
screen; sheets that rise and fall on a phone; Clear filters; a button from the plans to
the 3D tour; a scroll line under the floors; one card at a time on a phone). They read
the engine's parts and move them; an engine change would be design slots, not settings.

### `plans-floor.ts`: which floor is shown
- **What:** reads the pressed floor button in the plans and the tour, for the top bar.
- **Setting:** the engine telling the page which floor is shown.

---

## The 360° panoramas

### `panorama-walk.ts`: spots between panoramas, and the small map with its radar
- **What:** inside a panorama, a spot on the ground towards each neighbouring panorama;
  pressed, a walk (turn, step in, blur, the next panorama). A small map (the render
  team's top view) with a dot per panorama and a radar showing which way the visitor looks.
- **When:** any open panorama, every size.
- **Numbers:** each panorama's place is measured from the render team's key
  (`scripts/measure-panorama-key.mjs`); which way each picture faces is read by eye
  (`project/panorama-walk.ts`, ±15°); `EYE = 0.031`, `FULL_AT = 0.063` of the key's width
  (how low a spot lies); walk timings 650 / 320 / 900 ms.
- **Without it:** the panorama screen has no way to the others and no map.
- **Setting:** linked panoramas with positions and headings, and an exposed view
  (yaw, pitch, fov) and setter. Today it reads the viewer's React props.

---

## Loading

### `ripple.ts`: one loading look
- **What:** a ripple (two rings) in the page's blue, on the page before the map draws,
  over the 3D tour while it loads (its card and bar hidden, words kept for screen
  readers), and in place of the spin's bar.
- **Setting:** a way to give the engine's waits the project's look.
