# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

There is no build step, package manager, linter or test suite: plain HTML and browser scripts, published with GitHub Pages.

- Run: `python3 -m http.server 8000`, then open `http://localhost:8000/#/28` (the number is the 1-based slide).
- Syntax check: `node --check engines3d.js` (likewise for the other `.js` files).
- Everything visual has to be checked in a browser. Model code runs once at load, so an exception in any builder breaks all the 3D slides, not just its own; check the console. Emulating `prefers-reduced-motion` freezes the animations, which gives repeatable screenshots.

## Architecture

A Reveal.js 5.1.0 deck drawn over one full-window three.js r128 canvas (`#gl`). Both libraries are vendored in `lib/`, so the deck works offline; don't add CDN or npm dependencies. There are no ES modules: files are classic scripts sharing globals, and their order at the bottom of `index.html` matters (`aircraft.js` before the code that uses it).

### Slides drive the 3D scene through data attributes

Each `<section>` in `index.html` describes its 3D state. `apply(slide)`, in the inline script, reads it on every slide change; the `loop` function eases towards it.

- `data-scene`: `plane` (default), `engine`, `cockpit` or `airport`. `data-hide="1"` with no scene hides the canvas (2D slides).
- `data-view`: a camera position and target, looked up in `VIEWS` (`index.html`), then `COCKPIT_VIEWS` (`cockpit.js`), then `ENGINE_VIEWS` (`engines3d.js`). An unknown name silently falls back to `three`.
- `data-offset`: shifts the model right to clear the text column. `data-rotate`: auto-rotate.
- Plane: `data-part` (highlight), `data-explode`, `data-cs` and `data-anim` (control surfaces), `data-ghost`, `data-lesson`, and `data-plane="skylane"` to show the painted Cessna 182 instead of the colour-coded one.
- Engine: `data-engine` is a `make(name, …)` key. Cockpit: `data-ckanim` is `yokes`, `engine`, `controls` or `switches`.
- Airport: `data-apart` (highlighted groups) and `data-keep` (not dimmed) use `AGROUPS` ids; `data-tags` uses `ATAGS` ids.

`data-anim` has two meanings: on a `<section>` it selects a control-surface motion; on an element inside a slide it names a `LESSON_ANIMS` function.

### Models

- `index.html`: `buildPlane` (the Cessna 182 split into the five teaching parts, with hinged control surfaces; keep its shape in step with `buildSkylane`) and `buildAirport`.
- `aircraft.js`: `airframeKit` (lofting and aerofoil helpers, also used by `buildPlane`), `buildSkylane`, `buildATR72`. Built in metres, nose towards +x, ground at y = 0.
- `engines3d.js`: one `make(name, offsetX, build)` per cutaway engine, lying along x with the intake or propeller at the left. `build` returns `{spools, flows, glows, plumes, tags}`; `flows` are per-frame `dt` callbacks (the piston engine's crank mechanism is one). `EXAMPLES[name]` adds the small aircraft underneath, whose engine glows through `hiM`.
- `cockpit.js`: a Cessna 182D panel laid out in the pixel coordinates of a reference photo (named in the file header), converted with `PX()` and `PY()`. The yokes hide the panel, so they only show when `data-ckanim="yokes"`. One scripted flight model drives all the instruments so that their readings agree.
- `signs.js`: airfield signs, called from `buildAirport`. `traffic.js`: aircraft following timed routes; the start offsets were chosen so they stay apart, so recheck separation after changing a route or speed. Keep signs lower than the wings that pass over them.
- `lessons.js`: 2D canvas and DOM animations plus speech and audio clips. It runs without WebGL.

Airport materials must be created with `mat(groupId, …)` to be dimmed and highlighted with their group; pass `keep = true` for lights and signs, whose emissive colour must not be overwritten.

### When adding or removing slides

Counts are written by hand: "Engine n of 9" and "Airfield · n of 15" kickers in `index.html`, and the slide total in `README.md`. Every slide has speaker notes in `<aside class="notes">`.

Every animation needs a still state for reduced motion (the `reduce` flag; lesson animations are held at t = 6).
