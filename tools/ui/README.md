# Stable object identities

`app/src/main/assets/nautic-object-numbers.js` is the permanent birth registry.
Never renumber an existing entry or recycle its number. Every new durable UI
control must receive an explicit stable DOM id and an unused literal number in
this registry as part of the same change. The runtime never allocates numbers.

Current last allocated number: 943 (`sonarDeviceDepthScale`). Check all entries
before assigning the next unused number. Known historic fixed numbers remain.
Former device-local automatic numbers are replaced once by the shared registry;
they no longer depend on order of rendering or a device's local storage.

Temporary map features, works/sign result rows and anonymous controls remain
unnumbered. Group counts displayed on map markers are data, not object numbers.

297 is the parent switch for the whole sonar panel and its actions. Disabling
it also stops replay, sound, live reception and its device dialog. Enabling it
restores access; the user can reconnect from the sonar settings.

Run the DOM regression checks with jsdom@26.1.0 available on NODE_PATH:

    node tools/cameras/dashboard-ui.test.cjs
    node tools/sonarphone/startup.test.cjs


## Touch responsiveness

294 is `sondeurReplay`; 904 is `sondeurReplayClose`. The drawing remains unchanged. Invisible native hit padding aims for 44 px
where free space permits (up to 7 px per side), sharing gaps between neighbours. The replay timestamp can shrink/wrap its row instead of
pushing Quitter outside the clipped sonar panel. The normal compact toolbar and temperature placement remain unchanged. Hit
padding is a transparent button-owned pseudo-element, bounded by neighbouring
controls. There are no synthetic clicks or global click debounces.

Replay defers localStorage serialization and restores at most 2048 entries on
close. A second 294 click also closes the empty-recording state. Sonar toolbar,
settings and playback controls isolate their pointer/click events from the map;
the map busy tracker excludes interactive controls in capture phase.

`NODE_PATH=<jsdom node_modules> node tools/ui/touch-controls.test.cjs` exercises
first-click opening/closing with empty and 4000-entry histories, confirms unchanged compact
drawings and checks that 294/904 do not activate the map busy state.

`node tools/ui/touch-audit.cjs` uses Playwright Chromium to inspect all visible
buttons/role buttons/cards/inputs/selects in five UI states at 390x844, 844x390
and 1280x800. It samples nine points with elementFromPoint and outputs JSONL
with permanent IDs/numbers, sizes and blocking elements. Set NAUTIC_CHROMIUM_PATH
for an installed Chromium binary. Run this in a browser-equipped environment:
the current workspace lacks the Chromium executable and the CDN download is
blocked (403). No spatial audit results are claimed from jsdom. Android native
camera surfaces, system bars and physical touch jitter require device testing.


`node tools/ui/hit-targets.test.cjs` (with jsdom in NODE_PATH) verifies the
invisible-region geometry, shared horizontal/vertical/diagonal gaps, native
single-click activation and unchanged drawing dimensions. Runtime hit regions
refresh on layout/menu/scroll changes. Actual overlays and ancestor clipping
remain part of the browser/device audit, not a claim of the jsdom tests.
