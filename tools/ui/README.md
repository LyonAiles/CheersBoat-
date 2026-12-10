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
