# Experimental personal AIS overlay

Prepared for Nautic, disabled by default. Setting 944 enables Open Waters AIS around the application's current GPS. Requests use an 11 km bounding box buffer; display uses a true 10 km radius. A new subscription follows movement of 500 m. Positions older than five minutes disappear; after two minutes they fade. Static reports do not refresh position age. Backgrounding closes the connection. No chart means no vessel markers. Network reception is complementary: an empty result never establishes absence of boats.

Provider: https://openwaters.io/api/ais/ (anonymous personal use; commercial redistribution requires reviewing provider terms). Native WebView user agent identifies Nautic and its repository. No API key embedded. Initial technical test: REST and SSE accepted the Châtillon reference bounding box; REST returned no recent positions. Local coverage and Android behavior remain to be tested on a device.

Checks:
- `node tools/ais/ais.test.cjs`
- `NODE_PATH=/path/to/node_modules node tools/ais/ui.test.cjs`

Version 0.4.358 introduced the live overlay. Next update adds oriented boat silhouettes (orange underway, blue round stationary), a diffuse waterway-constrained ghost and trail (setting 947, default on), and optional closing/meeting time (948, default off). Confirmed markers remain at the received coordinates. Display updates once per second without extrapolating the confirmed position. Retains markers and open popups between refreshes.

Ghosts require usable connected waterway geometry and movement information; there is no straight-line fallback across land. Curvature reduces the prediction horizon from 180 seconds down to 15 seconds. Prediction stops at ambiguous junctions, dead ends, very sharp turns, and known locks/dams/weirs/tunnels/movable bridge references. An empty or incomplete works catalogue cannot establish a delay-free route: unknown obstacles remain unknown. The display says so. Projection stops after three minutes without a fresh position. Data over five minutes old still disappears.

Meeting time uses both vessels' along-route motion and appears only for positive closing speed, recent positions, suitable GPS accuracy and a common unambiguous route up to the estimated meeting. It is suppressed for an onshore observer; real traffic and ghosts still work from an onshore GPS, including Paris. No forced location or fictitious AIS packets are used. ETA is approximate, not a passage guarantee. Tests: `node tools/ais/motion.test.cjs` and existing core/UI checks. No collision alarms or guaranteed complete traffic coverage.
