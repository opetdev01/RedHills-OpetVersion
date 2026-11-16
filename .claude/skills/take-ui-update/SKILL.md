---
name: take-ui-update
description: Take the UI team's updates from a folder (usually on the NAS, \\CubeMainNas\...) into this project, file by file, cleaned against the engine's rules. Use when the user runs /take-ui-update <path> or says "take the UI updates from <path>".
---

# Take the UI updates

Written by map-init; `map-init --update` refreshes it. The input is a folder
path — usually on the NAS (`\\CubeMainNas\...`). It may be a git copy of
this project or a plain folder.

## Rules for the whole run

- **The source folder is read, never changed.** No edit, no commit, no
  checkout, no `git pull` in it — only reads (`git -C <path> log`,
  `diff`, `show`, `ls-files`, `status`) and copies *into* this project.
- **Never edit the engine.** What would need an engine change is listed for
  the owner, not done.
- **Commit and push only when the user says so.**

## Steps

1. **Reach the folder.** If it is a git copy and git answers *"detected
   dubious ownership"* (usual on the NAS), allow that one folder, and nothing
   else, with the `%(prefix)///` form:

   ```
   git config --global --add safe.directory '%(prefix)///CubeMainNas/share/path/to/folder'
   ```

   (the path with forward slashes, after `%(prefix)///`). Never change any
   other global git setting.

2. **Compare, file by file.** List every file that is new, changed or gone
   compared with this project. For a git copy, also read its log since this
   project's last UI change. Ignore `node_modules/`, `dist/`, `public/`
   (the commands write it) and lock files.

3. **Put each change in its right place.**
   - Styles → `src/ui/` or `src/theme/` (or the paths `map.config.ts` lists
     under `ui.styles`).
   - Words → `project/strings/`, in **every** language file. A word that
     came in only in English is added to the others too, marked for
     translation in the report.
   - Artwork → `assets/`, then `npm run assets` (base pictures) or
     `npm run layers` (overlays).
   - Content → `project/`.

4. **Clean it up against the engine's rules** before it lands:
   - no words in CSS (`content: "..."`) — they become catalogue keys;
   - no typed sizes of the artwork, coordinates or tile counts;
   - no `!important`, no `#root` selectors;
   - logical properties, not physical: `margin-inline-start`, not
     `margin-left`; `inset-inline-end`, not `right` — the map runs right to
     left in Arabic;
   - files nothing uses are left out, and files something uses but that did
     not come are named;
   - **anything that would need an engine change** is left out and listed for
     the owner.

5. **Check it.** Run `npm run check` and `npm run build`. Then open the map
   (`npm run dev`) and look at what changed, at phone width and in Arabic.

6. **Report briefly:** what came in, where each piece went, what was left out
   and why, and what needs the owner. Then stop. Commit and push (to
   `main`) only when the user says so — with `[release]` in the
   last commit's message only if they want it live.
