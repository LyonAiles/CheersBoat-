# SonarPhone settings retained for future requests

User reviewed the three SonarPhone settings tabs on 2026-12-10 and asked to keep
this inventory as reference, not to implement all of it now.

- Sonar: demonstration (keep hidden), gain, automatic/manual depth range,
  upper/lower display limits, depth cursor.
- Setup: units, chart speed, fish symbols/depth, fish alarm, depth alarm,
  trace sharing, battery alarm, transparency, privacy/authorization.
- Advanced: bottom lock, keel offset, temperature offset, colors, surface
  clarity, noise filtering, language and serial number.
- Existing documented device commands: beam and range; new manual ranges still
  need device validation. Never claim access to undocumented gain/filter commands.
- Application features that can be developed independently: waterline/quill
  reference, display window/cursor, units, temperature correction, alarms,
  colors/transparency, plotting speed and bottom-relative presentation.
- Full echo display / gain / filtering needs the waveform pipeline, separate
  from the single numerical depth currently used for navigation bars/relief.
- Fish identification and sharing/privacy equivalents are separate future work.
- Priority now: actual frame arrival -> immediate bar, no interpolated delay,
  no fictitious extra measurements. Equal values still receive separate bars.

Sonar colors encode echo intensity according to the selected palette and gain;
Nautic prudence/alert colors have a different meaning. Do not equate red echo
intensity with a shallow-water alarm or classify bottom material from color alone.
