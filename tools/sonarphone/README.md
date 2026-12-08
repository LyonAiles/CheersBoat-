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
frames become missing readings; missing readings never re-trigger the last
shallow-water sound. Last known values remain marked as missing by the existing
sonar UI. Hardware packets continue to be received at full speed; UI updates
have a user-selected limit of 1, 2, 5, 10 or 20 per second (default five). Counts and state transitions only are exposed;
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
