# Chromium Canvas bridge development build

The first Chromium slice reads Canvas submission statuses from an open signed-in Canvas tab. It uses the same Canvas parser, protocol, and exact webpage origins as the Firefox extension. The unpacked Manifest V3 build uses a service worker and Canvas-specific host access.

- [x] Build an unpacked extension with only the Kairos and Canvas content scripts. Verify that it uses a service worker and the expected site permissions.
- [x] Route Canvas requests through the existing read-only parser. Report whether a Canvas tab is open and correlate every result with the original request.
- [x] Run the unpacked extension in bundled Chromium with intercepted synthetic pages. Verify tab detection, a normalized Canvas response, and origin and permission boundaries with external traffic sealed.

Chrome Web Store submission, background completion, and other providers are follow-up work.
