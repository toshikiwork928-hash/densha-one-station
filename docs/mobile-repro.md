# Running mobile regression checks

These are offline QA scripts. They are not game features and do not add debug hooks to production. Run from a checkout of the app after npm ci. Use a different QA_OUT path for each revision to preserve evidence.

## Gameplay, all registered courses (no GPU)

    mkdir -p output
    node_modules/.bin/esbuild scripts/qa-full-runs.ts --bundle --platform=node --format=esm --external:three --outfile=output/full.mjs
    QA_OUT=output/full.json node output/full.mjs

Uses the normal game loop and the built-in QA driver at 50 ms per step (not real time). No position jumps. Each route uses a service and time with the longest available span. Compare the resulting full, ok, calls, passes and penalties fields. QA_ROUTES (comma-separated IDs), QA_TIME, QA_SERVICE and QA_DT narrow the check. Overlapping courses are not unique track mileage. The sample route sakuragaoka is registered but not on the public menu.

## Chromium touchscreen and rendering

Install optional QA dependencies away from the game runtime, then start a Vite server:

    npm install --prefix output/tools --no-save playwright-core@1.66.0 @sparticuz/chromium@158.0.1
    export QA_TOOLS="$PWD/output/tools" QA_URL=http://127.0.0.1:8765/
    node_modules/.bin/vite --host 127.0.0.1 --port 8765 --strictPort

Run the checks in an environment that can reach that server. If a cache of the pinned CDN assets is available, set QA_CACHE to its directory. It must contain absolute URLs in urls and textures, and corresponding resources by basename. Cached runs do not test CDN availability.

### Live clock and touchscreen only

    QA_EXPECT=紀ノ川 QA_OUT=output/live node scripts/qa-live.cjs

Defaults: local, misaki-wakayamako-up, 1-2 (和歌山市 to 紀ノ川). The runner presets the last route selection in clean browser storage, then interacts via actual Playwright touchscreen taps only. The game clock and animation loop are unmodified. The trace reads the Vite build's existing diagnostic globals, recording screenshots and projected pedestrian coordinates (projection alone does not prove visibility). Inspect the images separately. Slow software WebGL can take much longer than the timetable. The tap controller is for short, single-stop stages and is not a full route driver. QA_TIMEOUT limits wall time in seconds. For a shorter live check, QA_PARTIAL_SECONDS=120 stops after 120 game seconds and writes partial.json instead of claiming a completed stage.

### Control checks with accelerated gameplay OR scene probes

    QA_ROUTES=misaki-wakayamako-up QA_STAGE=1-3 QA_SERVICE=southern QA_VIEWS=393x850 QA_OUT=output/play QA_PLAY=1 node scripts/qa-touch.cjs
    QA_ROUTES=izumisano-wakayamako-up QA_SERVICE=southern QA_VIEWS=1129x938 QA_MODES=outside QA_POINTS='[["wakayama","紀ノ川",2485,42,"10:00:35"],["kino","紀ノ川",500,65]]' QA_OUT=output/spots node scripts/qa-touch.cjs

* QA_PLAY=1 tests a selected stage with real start/button taps and then the built-in driver's decisions sent to touch-button handlers as pointer events. The clock is accelerated and WebGL draws at checkpoints, with camera smoothing re-centered and scenery visibility refreshed after gaps. Temporary notification banners and their remaining display time are not representative at this rate. The test intercepts only the local Vite entry to expose the simulation step. It does not modify train positions.
* Without QA_PLAY, the script jumps to the requested positions for deterministic scene probes, not gameplay. Each route and viewport first gets a WebGL and touch-control check. In this mode, the last viewport is used for stored scene frames. QA_POINTS entries are [label, station or null, remaining meters or absolute chainage, km/h, optional HH:MM:SS]. For passing stations the reference is the back of the train clearing the platform. QA_STEP defaults to 4000 m, QA_STATIONS=1 adds every station, QA_ALL_IMAGES=1 saves each sample, QA_MODES=cab,outside tests both cameras. The HUD rectangles are logged per position. Synthetic times, signals and speeds in this mode are not gameplay judgments.
* For production controls only, set QA_DIST=1 and QA_URL to the production preview: no simulation hooks or position changes. The unlisted sample route is skipped.
* Overrides apply to the selected run: QA_ROUTES, QA_SERVICE, QA_STAGE, QA_TIME, QA_VIEWS (comma-separated CSS pixel sizes), QA_OUT. Use separate processes in sequence for different scenarios. The headless Chromium binary uses SwiftShader: neither desktop software-WebGL timings nor Chromium heap totals are physical Android GPU or FPS measurements.

### Wakayamashi pedestrian and footbridge

    QA_ROUTES=misaki-wakayamako-up QA_STAGE=1-2 QA_SERVICE=local QA_VIEWS=393x850 QA_WALK=1 QA_OUT=output/walk node scripts/qa-touch.cjs

This diagnostic places a fixed developer camera at the port end of each island and samples 60 seconds of scenery animation in quarter-second increments. It measures the rendered profile transforms relative to each island and the three footprints of its footbridge support. It does **not** estimate a person's outline from those transforms: the stored gap is a center-to-obstacle distance. Inspect the screenshots on approach, while turning and on departure. Use QA_WALK=baseline only when intentionally collecting evidence of the original defect; that mode records, rather than rejects, support contact. This mode is not a normal gameplay view or a test of boarding.

For an isolated regression comparison, use QA_WALK=1 QA_OUT=output/islands node scripts/qa-island-scene.cjs instead. No Vite server or CDN cache is needed. It renders just the station, catenary and pedestrian modules, using the same diagnostic camera and measurements. Do not call that an interactive gameplay test or use its light, train occupancy or scenery to judge the full game.

In the full Vite probe, QA_GC=1 requests a single Chromium garbage collection after loading, before the first touch. The pre/post heap snapshots are logged. This option is for memory-constrained software-WebGL hosts, not performance or default user experience measurements. Explicit QA_STAGE requests now fail rather than silently accepting the game's fallback when that service does not offer the selected stage.
