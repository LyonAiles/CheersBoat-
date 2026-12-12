# Nautic AIS

Personal experimental Open Waters overlay: https://openwaters.io/api/ais/ . Disabled by default (944); current foreground GPS selects an 11 km subscription box, display uses a true 10 km circular radius around received positions. Application/version/contact are in the native WebView user agent. Coverage is not guaranteed. No collision alarms.

## Display

- Oriented 14×18 px glyphs, no heavy outline or shadow. Stationary boats are round; indeterminate movement is a grey diamond.
- Only vessels closing relative to the actual GPS and observer velocity receive projection calculations. Observation works on land without relocating GPS to the river.
- Each closing vessel has a session colour shared by its received origin, ghost and connecting trail. Confirmed markers remain above overlapping ghosts. Markers/popups are retained across refreshes; MapLibre pools reset when map instances change.
- Ghosts and trails: 947. Default visual survival is 30 minutes from the original position timestamp, configurable 5–60 minutes (slider 952, readout 953). They fade gradually. Available connected geometry guides the path. On missing geometry, ambiguous junctions or trace ends, continue at the last usable course for at most 100 metres or sixty seconds of travel, whichever is shorter, explicitly marked ≈ / approximate. Once capped, keep the ghost visible but stationary until a new report or visual expiry. Known blocking works hold the estimate before the obstruction.
- Received positions over five minutes old are historical, never described as recent. They and their ghosts are hidden by default; optional control 954 enables their display. Display filtering is independent of retaining records for the selected ghost lifetime. Historical originals stay at full opacity, with age shown in the popup; only ghosts fade. Originals and ghosts expire together at the selected visual lifetime; their source timestamps are never renewed to simulate freshness. With ghosts off, normal five-minute retention applies.
- Optional time (948): only positive closing, a suitable connected trace and recent data. On land it is labelled “passage au plus près”, not an actual encounter. No ETA is inferred from old projected positions.

## Automatic Trématage

Opt-in 949, threshold slider 950 / readout 951: 0.5–15 minutes, default 3. Independent of ETA-label or chart visibility. Requires GPS <=20 seconds old, accuracy <=40 m, known own heading, same-heading rear catch-up, AIS position <=60 seconds old, and two distinct concordant position timestamps. Shares known-works/route checks. One guarded activation per approach; never toggles off an active mode or overrides a pending command. Rearms after two minutes without eligibility. Manual override remains effective. No automatic stop/base return. Historical/approximate ghosts cannot trigger it.

## Reception and cadence

SSE supplies live events and an initial replay. A real Paris capture on 12 December 2026 contained both a substantial twenty-minute backlog and fresh reports. The actual decoder accepted fresh captured messages. Historical replay alone can explain an empty recent-position count; it cannot establish a handset-specific failure remotely.

A no-cache REST snapshot is read at connection, then at most every 30 seconds if SSE provides no new valid position. It uses the selected visual lifetime for max_age. Only positional message types are accepted from REST: a static-message seen timestamp does not prove position freshness. Requests are aborted on disable, background or reconnect. Source timestamps are preserved. Status separates recent/historical positions; settings include compact received/rejected message counts. Backgrounding closes SSE.

Observed refresh cadence is displayed in status 945 and per-vessel popups. Last eight reception gaps per vessel, five-minute window, minimum two intervals. The fleet banner averages per-vessel means, not interleaved boat-message gaps. JSON-derived live events may be marked synthesized by the provider and still count when their position time advances. Explicit REST snapshots, duplicate/static/out-of-order times, stale events, delivery bursts and reconnect/background gaps do not count. Before sufficient samples: “en mesure”. This measures reception, not the one-second ghost animation or a guarantee of the next message.

## Checks

Pure Node tests: ais, cadence, provider, motion, trematage. jsdom tests: ui, vector, presentation, cadence-ui, snapshot, lifetime. CI also runs sonar, camera, daily-water and touch regressions before Android tests and signed APK compilation. Device appearance and local provider coverage require field review.

Contrast correction: AIS glyphs no longer inherit chart transparency; chart opacity applies to base tiles/MapLibre canvas only. Origin glyphs always have opacity 1 (including historical moving reports) and more saturated, darker identity colours. Only ghosts fade. Vector connecting lines are now a separately projected SVG overlay above the 3D canvas, with a thin dark contrast underlay and a bright coloured core (same vessel identity); approximate segments retain dashes. The overlay follows move/resize/bearing/pitch and is cached when the camera is unchanged. Leaflet uses the equivalent paired contrast lines. These are line underlays, not boat outlines. Tests cover old opaque origins, faded ghosts and camera reprojection; actual device visual review remains necessary. Included in the signed update.

Approximate dotted lines use a one-pixel coloured core and two-pixel contrast underlay, dash 3 / gap 5, in SVG and Leaflet. Guided solid lines keep their existing contrast. History tests cover default hiding, explicit opt-in, retained coordinates, persistence, the straight-path cap and long-lived frozen ghosts.

Stacking/refresh correction: near-parallel overlapping trails occupy stable parallel screen lanes ordered by MMSI (8 px spacing), with short endpoint tethers to their unchanged origin/ghost coordinates. True crossings are not treated as shared tracks. The same geometry helper is used by MapLibre SVG and Leaflet. A genuinely newer position (or same-time changed coordinates) replaces the origin and pauses its ghost plus line for three seconds measured from receipt, even if the source timestamp is delayed. Duplicates, static metadata and older packets do not restart the pause. Other vessels are unaffected. No changes to geographical AIS positions, source timestamps or estimation lifetime. Included in the signed update.
