# Red Hills Map — for the UI team

Read this first, and have your AI read it first. It is the whole of the rules.

## What you change

**Stylesheets only.** Everything you may change is a `.css` file under
`src/`, and anything under `src/theme/` (or the paths `map.config.ts` lists
under `ui.styles`). A pull request from your branch that touches any other
file fails its check, naming the file. If a change needs code, ask the
project's owner.

- **Work on a branch named `ui/…`**, such as `ui/new-card-colours`, and open
  a pull request. Your changes need your team's approval; the rest needs the
  owner's.
- **Start with `src/theme/tokens.css`.** One value there restyles every
  control that uses it: the panels, the pills, the accent, the corners, the
  shadows, the font. Each line says what it paints.
- **Then a component's own stylesheet**, beside it. `project/data/ui-screens.json`
  lists every screen the map can show, with its stylesheet and the class names
  on its elements — the engine's controls too.

## Rules

1. **Never rename or remove a class.** The class names are a contract between
   the code and your stylesheets. Style them; do not change them. Need a new
   one? Ask the owner.
2. **No words in CSS.** Not in `content`, not anywhere. Every word lives in the
   catalogues (`project/strings/`), in every language the map speaks, and
   `map-check` refuses a stylesheet that shows one.
3. **Never hide text by giving it size 0** (`font-size: 0`, `width: 0` on
   words, and the like). The developer's edit version puts a pen on each text
   it can change, where the browser draws that text: shrunk to nothing, it
   still counts as shown, and gets a pen in an empty spot. Hide with
   `display: none`, or leave it.
4. **Your rules win without tricks.** The engine's stylesheets sit in a cascade
   layer, so a plain selector of yours beats them whatever the order or
   specificity. No `!important`, no `#root` in front.
5. **Test at phone width** (390 × 844) as well as on a desktop, and **in a
   right-to-left language** (Arabic, where the map offers it: `?lang=ar`).
   Use logical properties — `margin-inline-start`, `inset-inline-end` — never
   `left` and `right`, so one stylesheet serves both directions.

## Running it

- `npm install`, then `npm run dev`, and open the address it prints. Your
  stylesheet changes show as you save.
- `npm run ui` lists the screens again after the owner adds one.
- `npm run build` must pass before you open a pull request; it runs
  `map-check`.

## Seeing it on a real phone

Every branch you push gets its own preview on Vercel: open the pull request and
press the preview link Vercel posts on it, or ask the owner for access to the
project's Vercel deployments, where each branch's row has a **Preview** button.

## When a new screen needs designing

You are told: each time the main branch gains a new or changed screen, an
issue labelled `ui` is opened with its name, its stylesheet, its classes and a
link to see it. Close it with the pull request that designs it.
