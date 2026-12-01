# Kairos Canvas Bridge for Chromium

Build the unpacked desktop development extension with `npm run build:chromium-extension`. In Chrome or Edge, open the extensions page, enable Developer mode and choose **Load unpacked**. Select `artifacts/chromium-extension`.

Keep a signed-in tab on `canvas.uw.edu` open in the same browser profile. Open Kairos and run a Canvas submission-status sync. The extension returns normalized statuses to the Kairos page from the open Canvas tab.

This build supports foreground Canvas status reads. Its host access is limited to Canvas, `mykairos.me` and the two existing loopback development origins. It uses a Manifest V3 service worker. The browser verification uses an unpacked build in bundled Chromium with synthetic Canvas data.

Run the verification with `npm run verify:chromium-extension` after installing the Playwright Chromium browser.
