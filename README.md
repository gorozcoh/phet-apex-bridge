# PhET bridge for Oracle APEX (Projectile Motion 1.0.33)

A small script that lets a compiled [PhET](https://phet.colorado.edu) simulation report what the student does
(shots, landings, screen changes, target moves) to the web page that embeds it, using `window.postMessage`.
It was written for the virtual lab of the Intranet Corazonista, an Oracle APEX application for a school in
Colombia, where each event is stored as study evidence and shown to the teacher.

This repository is the **corresponding source** of the adapted simulation that the school serves to its
students: the original PhET source (at the exact commits listed below), the bridge, and the tool that joins them.

> This is an independent adaptation. It is not produced, reviewed or endorsed by PhET Interactive Simulations
> or the University of Colorado Boulder.

## What is here

| File | What it is |
| --- | --- |
| `cz-phet-bridge.js` | The bridge (v3). Comments are in Spanish. |
| `tools/inject.py` | Inserts the bridge before `</body>` of the compiled simulation. |
| `build/dependencies.json` | The PhET repositories and commits of the build (Projectile Motion 1.0.33). |
| `LICENSE` | GNU GPL v3, the license of the PhET simulation code and of this adaptation. |

## Messages

From the simulation to the page (`targetOrigin` is the page origin, never `*`):

```js
{ source: 'cz-phet', v: 1, sim: 'projectile-motion', type, seq, t, data }
```

| `type` | `data` |
| --- | --- |
| `READY` | `screens`, `version`, `bridge` |
| `SCREEN` | `screen` (index), `showingHome` |
| `FIRE` | `screen`, `angle`, `speed`, `height`, `mass`, `diameter`, `dragCoef`, `object`, `air`, `gravity`, `altitude`, `targetX` |
| `LANDED` | `screen`, `x`, `stars`, `targetX`, `maxHeight`, `time`, `angle`, `speed`, `height`, `air` |
| `TARGET_MOVED` | `screen`, `x` |
| `RESET` | `screen` |

From the page to the simulation (accepted only from the authorized origin and the parent window):

```js
{ source: 'cz-apex', type: 'SET_TARGET', screen, x }
```

The page passes its origin in the iframe URL, after `#` so it never reaches the server:

```html
<iframe src=".../projectile-motion_1.0.33_cz.html#czOrigin=https%3A%2F%2Fyour.site" sandbox="allow-scripts"></iframe>
```

Without `czOrigin`, or outside an iframe, the bridge does nothing. With `sandbox="allow-scripts"` (no
`allow-same-origin`) the frame has an opaque origin, so the page must check `event.source === iframe.contentWindow`
instead of `event.origin`. The school serves the file with this Content Security Policy:
`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;
media-src data: blob:; connect-src 'none'; sandbox allow-scripts; frame-ancestors 'self'`.

## How it hooks the simulation

The bridge waits for `phet.joist.sim` and wraps methods of each screen model, which joist creates lazily
(so it checks every second): `cannonFired`, `reset` and `score.scoreIfWithinTarget`; it also listens to
`screenIndexProperty`, `showHomeScreenProperty` and `score.targetXProperty`. Nothing in the simulation changes
otherwise.

## Rebuild

1. Clone each repository in `build/dependencies.json` from `https://github.com/phetsims/<repo>` and check out
   its `sha`. Clone `phetsims/babel` too, at `001a65b1eee884396a8afdce5a06730c76310e9b`
   (the build reads its `localeData.json`).
2. In `chipper` and `projectile-motion`, run `npm install`; then, in `projectile-motion`:
   `npx grunt --brand=adapted-from-phet`. The output is `build/projectile-motion_en.html`.
3. `python3 tools/inject.py projectile-motion/build/projectile-motion_en.html cz-phet-bridge.js projectile-motion_1.0.33_cz.html`

The school's file has SHA-256 `52cd3053705d31bd6c3f59b9356626b9799ab034eb40cbfebc62e995d1e24c7c`; step 3 over
the original build reproduces it byte for byte.

## Licenses and credits

- Simulation: **Projectile Motion** by PhET Interactive Simulations, University of Colorado Boulder,
  <https://phet.colorado.edu>. Version 1.0.33 (published 2026-03-27), licensed
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); its source code is GPL v3. **Adapted**: the bridge
  was added.
- Bridge and inject tool: GPL v3 (see `LICENSE`), Gustavo Orozco, Colegio Corazonista, 2026.

## En español

Puente entre una simulación PhET compilada y la página de APEX que la muestra: cuenta disparos, aterrizajes,
cambios de pantalla y movimientos del blanco con `postMessage`, y recibe el blanco del reto. Este repositorio
publica el código fuente correspondiente de la simulación adaptada que el Colegio sirve a sus estudiantes, como
pide la licencia GPL v3 del código de PhET.
