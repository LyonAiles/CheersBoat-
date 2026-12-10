# SonarPhone SP200A

Foreground Android UDP adapter to the explicitly connected SonarPhone Wi-Fi,
192.168.1.1:5000. Enable in the sonar settings. Only its UDP socket is bound to
Wi-Fi; other network traffic is not rebound. No remote access to the user's LAN.

Wire-format source: Jim McKeown's observations and SP200A implementation,
https://github.com/jim-mckeown/SP200A-Client/blob/main/SP200AProtocol_20221223.pdf
(last update 2022-12-23). This implementation uses those documented format facts;
it does not embed the ESP32 / SeaTalk code. Hardware validation remains required.

FX discovers the established master; FC uses that device-provided identity to
request the stream. Initial master registration must already have been made in
the official SonarPhone app. No new pairing, password change or factory reset.
FC explicitly selects metres, the automatic or manual range from the device
controls popup, and the beam shown in Nautic (20° by default). Repeated every 10 seconds, as the documented stream lasts at least 30s.

Only complete REDYFC frames with valid magic, declared size, units and fractions
are decoded. Feet are converted to metres. Zero, out-of-range values and lost
frames are distinguished: a received frame without usable echo creates its own
missing column. The numerical display retains the last valid number with 55%
opacity for no echo and 25% for absent frames, without dash or asterisk. All decoded frames are delivered without a
user sampling limit. Threshold sounds do not loop or overlap; a playing sound
finishes before another can start. Counts and state transitions only are exposed;
no credentials, master MAC, serial number or per-frame log is stored.

Displayed value is the numerical distance reported by the SP200A, with no
inclination or transducer immersion correction. An air test validates transport,
not underwater accuracy. Raw echo samples are not yet used to infer obstacles.

Local protocol test (JDK, no Android dependency):

    python tools/sonarphone/test.py

The same protocol cases run as JUnit tests in the Android build workflow.

## Display

Bar / relief selection also applies to hardware and replay. Live relief extrudes
the measured centre value across the drawing without invented lateral obstacles.
The optional decorative stones and plants remain available with live bars.
Live bars use elapsed time for width and join depth endpoints only across valid
echoes. Optional live smoothing affects graphics only: raw recordings, numerical
readout and alarm comparisons remain unchanged. Relief drawing is capped at
about 15 fps, runs only for a sample interval and stops when hidden.

Additional checks:

    node tools/sonarphone/scroll.test.cjs
    node tools/sonarphone/bridge.test.cjs
    node tools/sonarphone/render.test.cjs

## Device controls popup

Opens from sonar settings: beam, automatic/manual range in whole metres, and
Nautic delivery limit. Range encoding is documented but new manual-range
controls still require SP200A hardware validation. This is separate from the
graphical depth maximum, which never changes hardware range or prudence.

The counters distinguish decoded network frames and delivered samples, with an
observed network frame rate. Neither the cumulative counter nor the hardware
ping rate is a user setting. The popup does not claim support for gain, power or
firmware filtering. No commands are sent until Apply (or the existing beam
selector) is used. New options are validated before replacing preferences.

    node tools/sonarphone/controls.test.cjs

Startup regression test: install jsdom@26.1.0 outside the project, then run
`NODE_PATH=<installation>/node_modules node tools/sonarphone/startup.test.cjs`.
The full module is executed against a real DOM, including the dialog mounted
outside the sonar panel. Native ready/connect, options and incoming samples
are exercised. This check is mandatory before the APK build.

## Dense frames and metre boundaries

Visible bar history is retained by accumulated pixel width, not by an assumed
fixed number of columns. A retained column is at least one CSS pixel wide.
The recent in-memory graph holds 2048 entries; recorded history remains separate.
Network frame totals and delivered graph sample totals are labelled separately.

Two published decoders disagree on the fractional byte at offset 25. The
SP200A-Client reference uses hundredths; SonarPhony pingMsg.cc uses tenths:
https://github.com/scherererer/SonarPhony/blob/master/library/sonarphony/pingMsg.cc

Tenths is now the explicit default because it matches the user's observed
2:3, 2:2, 2:1, 1:9 progression (2.3, 2.2, 2.1, 1.9 rather than 2.03, 2.02,
2.01, 1.09). This remains to be verified against the actual device. The device
controls popup provides a persistent format selector, number 943, with explicit
tenths/hundredths compatibility. No value-dependent guessing is performed.
Both formats have separate regression tests; an invalid fractional field for
the chosen format is rejected rather than silently mis-scaled. On integer-depth transitions, the compact
operation journal records the previous/current raw whole and fractional fields
plus units, at most once per 10 seconds. No complete frames or credentials.

## Direct arrival priority (2026-12-10)

Direct mode is the default after a one-time migration: no intentional depth
sampling limit. Valid frames are transferred in short batches (16 ms) and keep
their receive timestamps, order and duplicate values. A batch produces one bar
per retained frame at the next browser paint, with no interpolated movement.
Only new bars are created; existing visible nodes are reused and pruned by
pixel coverage. Numerical readings and alarm comparisons remain separate from
cosmetic choices. Repeated shallow peaks are not averaged away.

Queue capacity is 256 pending samples. If overloaded, omitted samples are
counted explicitly and the shallowest omitted sample is retained in addition
to the newest 256. Batching stops and clears on disconnect/backgrounding.
The former 1/2/5/10/20 Hz sampling limiter is removed; old preferences cannot suppress frames.

Historical local storage is deferred until idle (or 1 s fallback), while
pagehide/stop still flushes it. Missing-echo checks allow for transport batch
latency. Idle water animations pause while the sonar receives data and resume
through the normal idle delay when reception stops.

    node tools/sonarphone/realtime.test.cjs


## Explicit session control (0.4.354)

Cold startup resets acquisition to OFF; the ready bridge only reports status.
Button 297 starts acquisition and shows the graph. Subsequent clicks hide/show
it while depth, temperature and recording continue. Hidden graph samples update
currentReading but never append to the graphical history. A 650 ms hold stops
the link, timers and sounds, clears the current display and ignores late frames.
A later click starts a fresh session. The old automatic-threshold graph option
is hidden so it cannot contradict the manual display state.

Missing-frame detection uses 500 ms until cadence is known. Every bar has a
3 px minimum height (including out-of-scale depths). Relief rendering also uses
heldDepth for no-echo/absent entries, with the corresponding attenuation.


## Uniform live columns (0.4.355)

Live acquisition always uses adjacent integer-width columns, regardless of an
old relief or smoothing preference. Each accepted sample is appended once;
absent frames still append the last known height during loss/retry states.
There is no translating strip, interpolation, rounded corner gap or border
shadow. One shared vertical light-to-dark gradient is used for all threshold
and reception states. Only the numeric reading retains reception attenuation;
bar opacity remains identical. Demo animation stays separate.
