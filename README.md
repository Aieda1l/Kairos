# Kairos

[![CI](https://github.com/Aieda1l/Kairos/actions/workflows/milestone-2-ci.yml/badge.svg?branch=main)](https://github.com/Aieda1l/Kairos/actions/workflows/milestone-2-ci.yml?query=branch%3Amain) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Kairos brings Canvas, Gradescope, and Ed coursework into one dashboard. See what's due, browse a calendar, and check submission status and published grades where available. Kairos is an independent student project built with University of Washington students in mind.

[Open Kairos](https://mykairos.me/) · [Try guest mode](https://mykairos.me/guest/upcoming) · [Privacy](https://mykairos.me/privacy) · [Support](https://mykairos.me/support)

## Get started

- **Guest mode** saves coursework and preferences in this browser without a Kairos account. Canvas feed and Ed requests pass briefly through the server. Credentials stay in memory unless you choose to remember them on this device.
- **Account mode** saves your dashboard to a Kairos account. Sign in with Google or Microsoft. You can optionally publish deadline copies to Google Calendar, Outlook / Microsoft 365, or an existing writable iCloud calendar named **Kairos**. Calendar connections are separate from sign-in.

In **Sources**, connect the tools you use.

| Source | What Kairos reads | Setup |
| --- | --- | --- |
| UW Canvas (`canvas.uw.edu`) | Deadlines and submission status | Add your private Canvas calendar feed for deadlines. Use Kairos Bridge and an open, signed-in Canvas tab for submission status. |
| Gradescope | Assignments, submission status, and published grades | Open a signed-in Gradescope tab with Kairos Bridge, then discover and select your courses. |
| Ed | Lessons, due dates, and completion status | Add a personal Ed API token, then select your courses. |

Install Kairos Bridge for desktop Chrome from the [Chrome Web Store](https://chromewebstore.google.com/detail/kairos-bridge/cmpgedbkjlmjkoakomfcfmflcaeikege) or for desktop Firefox from [Mozilla Add-ons](https://addons.mozilla.org/en-US/firefox/addon/kairos-bridge/). Keep the provider tab open in the same browser profile as Kairos.

## Local development

Requires Node.js 22.13 or later and npm. Start the development server from the repository root.

```bash
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The dev command applies migrations to local D1 before starting vinext. Use [`.env.example`](.env.example) as a reference for local provider settings and keep credentials in private environment files. See the [provider configuration guide](docs/deployment/public-beta-providers.md) for OAuth clients and callbacks.

To test the browser bridge locally, build the extension for your browser.

- **Firefox** — Run `npm run build:extension`. Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `extension/firefox/manifest.json`.
- **Chrome or Edge** — Run `npm run build:chromium-extension` and load `artifacts/chromium-extension` as an unpacked extension. [Detailed instructions](extension/chromium/README.md)

### Checks

```bash
npm test
npm run lint
npm run typecheck
npm run db:verify
npx playwright install chromium firefox
npm run test:e2e
npm run verify:chromium-extension
```

Provider and browser tests use synthetic fixtures. Playwright runs against a temporary local D1 database.

## Project documentation

- [Cloudflare deployment runbook](docs/deployment/cloudflare.md)
- [Guest-mode architecture and operations](docs/deployment/guest-free-processing.md)
- [Incident response](docs/deployment/incident-response.md)
- [Privacy](https://mykairos.me/privacy), [Security](https://mykairos.me/security), and [Terms](https://mykairos.me/terms)

## License

Kairos is released under the [MIT License](LICENSE). Browser bundles include applicable [third-party notices](extension/firefox/THIRD_PARTY_NOTICES).
