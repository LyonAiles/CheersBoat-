# Experimental personal AIS overlay

Prepared for Nautic, disabled by default. Setting 944 enables Open Waters AIS around the application's current GPS. Requests use an 11 km bounding box buffer; display uses a true 10 km radius. A new subscription follows movement of 500 m. Positions older than five minutes disappear; after two minutes they fade. Static reports do not refresh position age. Backgrounding closes the connection. No chart means no vessel markers. Network reception is complementary: an empty result never establishes absence of boats.

Provider: https://openwaters.io/api/ais/ (anonymous personal use; commercial redistribution requires reviewing provider terms). Native WebView user agent identifies Nautic and its repository. No API key embedded. Initial technical test: REST and SSE accepted the Châtillon reference bounding box; REST returned no recent positions. Local coverage and Android behavior remain to be tested on a device.

Checks:
- `node tools/ais/ais.test.cjs`
- `NODE_PATH=/path/to/node_modules node tools/ais/ui.test.cjs`

Not yet released. No collision alarms or guaranteed complete traffic coverage.
