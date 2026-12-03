# Kairos Bridge for Chromium

Install Kairos Bridge for desktop Chrome from the [Chrome Web Store](https://chromewebstore.google.com/detail/kairos-bridge/cmpgedbkjlmjkoakomfcfmflcaeikege).

Build the unpacked desktop development extension with `npm run build:chromium-extension`. In Chrome or Edge, open the extensions page, enable Developer mode and choose **Load unpacked**. Select `artifacts/chromium-extension`.

Keep a signed-in tab on `canvas.uw.edu` or `www.gradescope.com` open in the same browser profile as Kairos. For Canvas, run a submission-status sync. For Gradescope, discover courses, save your selection, then sync. Kairos Bridge 0.6.0 adds Gradescope to the Chromium build.

This build supports foreground Canvas status and Gradescope coursework reads. The development build grants site access to UW Canvas, Gradescope, `mykairos.me`, and the two loopback development origins. It uses a Manifest V3 service worker. The browser verification runs an unpacked build in bundled Chromium with synthetic provider data.

Run the verification with `npm run verify:chromium-extension` after installing the Playwright Chromium browser.

For the Chrome Web Store candidate, run `npm run build:chromium-extension -- --store`. The output in `artifacts/chromium-store-extension` grants site access to `mykairos.me`, `canvas.uw.edu`, and `www.gradescope.com` and includes the 128-pixel store icon. Zip the files at the root of that directory. Run `npm run verify:chromium-extension -- --store` to exercise the store build at the production origin with synthetic provider data and confirm the bridge is unavailable on loopback.
