# Kairos Luminous Glass verification

The redesigned frontend is available for local review on `feat/kairos-luminous-glass`. The verified code reference is `e9b14ba`, based on `origin/main` at `9318b51`. The [design specification](../specs/kairos-frontend-redesign.md), [route and state audit](../specs/kairos-frontend-route-audit.md), [implementation plan](../plans/kairos-frontend-implementation.md), and [decision log](../../decisions/frontend-redesign.md) describe the original scope and design decisions.

## Implemented scope

| Area | Changed files |
| --- | --- |
| Landing, sign-in, public documents and 404 | `src/app/page.tsx`, `src/app/sign-in/`, `src/app/{privacy,terms,support,security}/`, `src/app/not-found.tsx`, `src/features/marketing/`, `src/components/public-*.tsx` |
| Shared appearance and navigation | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/`, `src/components/{app-shell,app-sidebar,mobile-nav,workspace-navigation,theme-provider,theme-toggle}.tsx`, `src/features/guest/guest-shell.tsx`, `public/fonts/` |
| Coursework and calendar | `src/app/(dashboard)/`, `src/app/guest/`, `src/features/assignments/`, `src/features/sync/connected-source-sync-controls.tsx` |
| Setup, sources, calendars and data management | `src/features/{auth,onboarding,sources,settings,account,recovery,guest}/` |
| Firefox Bridge and validation | `extension/firefox/popup.html`, `extension/firefox/tests/popup.test.ts`, `playwright.config.ts`, `tests/component/`, `tests/e2e/`, `package.json`, `package-lock.json` |

The [changed-file inventory](../../../artifacts/frontend-redesign/final/changed-files.txt) lists all 138 paths through the verified code reference. The branch diff is empty for `src/app/api/`, `src/lib/`, `auth.ts`, `src/proxy.ts`, `migrations/`, `wrangler.jsonc`, and both extension manifests. The design uses existing runtime UI dependencies and native modal behavior. The additions are the self-hosted Geist asset with its license and the development-only axe runner.

## Verification

| Check | Observed result |
| --- | --- |
| `npm run typecheck` | Passed after regenerating Next route types. |
| `npm run lint` | Passed with zero errors and six existing warnings. |
| Vitest | One complete native run passed 2,529 tests with 53 skips. A later full run passed 2,529 with 53 skips and encountered a Windows `EPERM` on a generated-directory rename during guest package test setup. The 19-case guest package suite passed on the exact final code using its supported separately generated build receipt. The junction check also passed on an earlier Linux Node 22 candidate. |
| Playwright | The first all-project run reported 240 passes, 15 failures and 10 skips. Provider scopes, compact guest navigation, visible Calendar state, setup focus and verification retry were corrected and rechecked. The expanded affected-suite rerun reported 149 passes, 10 skips and three native startup or request timeouts. The isolated final run passed all 13 executed tests, including all three prior problem cases, both identity providers in Chromium and Firefox, modal Escape focus and deferred setup conflict. Five Firefox cases were skipped because the pixel references are Chromium-specific. |
| Accessibility and responsive layout | Axe passed the scanned public, account and guest scenarios in Chromium and Firefox at 375px and 1440px. Browser checks covered dialogs, route titles, keyboard focus and navigation, 320px reflow, and the 1024px navigation transition. The narrow timezone form and recovery banner were visually reinspected after their layout fixes. |
| Visual comparison | The five pinned Windows/Chromium pixel comparisons passed without refreshing their baselines in the final run. Matrix captures cover 18 route entries at 375px, 768px and 1440px, including the guest redirect. |
| Guest availability | The separate disabled-feature run verified that both guest entry CTAs are absent and `/guest/upcoming` returns the themed HTTP 404. |
| Build and local runtime checks | `npm run build:vinext`, D1 migrations, the production safety check, request-time dashboard verification, and all 80 guest worker asset cases passed. Both `npm run build` attempts compiled the Next compatibility output and then exited on the inherited Next.js security advisory. |
| Browser extensions | Firefox build, lint and packaging and Chromium development-bridge verification passed. A disposable Firefox 161 profile loaded the temporary add-on and verified its version, the idle state and detection of public Canvas and Gradescope tabs. |

Development logs showed vinext optimization and React development-renderer warnings, and some native cold requests timed out before returning a response. The narrowed browser reruns used fresh fixtures and an isolated server. Sign-in transport, calendar consent and coursework scenarios used local test fixtures. Live provider consent and a complete assistive-technology audit remain outside the recorded evidence.

## Screenshots

The [final artifacts folder](../../../artifacts/frontend-redesign/final/) contains 70 captures. The routes folder contains 54 light and six dark captures. The snapshots folder contains the five compared references. States contains denied verification and active and deferred setup. Extension contains the two installed Firefox popup captures.

- [Desktop landing](../../../artifacts/frontend-redesign/final/snapshots/frontend-visual.spec.ts/chromium/landing-1440.png)
- [Mobile Upcoming](../../../artifacts/frontend-redesign/final/snapshots/frontend-visual.spec.ts/chromium/upcoming-populated-375.png)
- [Mobile Calendar agenda](../../../artifacts/frontend-redesign/final/snapshots/frontend-visual.spec.ts/chromium/calendar-agenda-375.png)
- [Mobile Settings](../../../artifacts/frontend-redesign/final/routes/light-375-settings.png)
- [Firefox popup](../../../artifacts/frontend-redesign/final/extension/firefox-bridge-provider-tabs.png)

For the pixel recheck, use the same Windows and Playwright 1.63 Chromium environment. Set `KAIROS_VISUAL_REGRESSION=1`, point `KAIROS_VISUAL_SNAPSHOT_DIR` to the artifacts `snapshots` folder, and set `KAIROS_VISUAL_ENVIRONMENT=windows-x64-playwright-1.63-chromium-geist-1.900`. Run `npm run test:e2e -- frontend-visual --project=chromium --grep "pinned host pixel comparisons"`.

## Release status

The original production dependency gate was cleared by the runtime patch, verified on Luminous Glass at `d209f64`. The independently tested patch is `49e91f3` on `fix/kairos-runtime-advisories`.

- Updated Next.js to `16.4.6`, React, React DOM and React Server Components to `19.3.1`, Zod to `4.6.6`, and fast-xml-parser to `5.12.1`. The lockfile also resolves fast-uri `3.1.9` and Terser `5.51.4`. [Next.js security release](https://nextjs.org/blog/november-2026-security-release) · [React Server Components advisory](https://github.com/advisories/GHSA-xqc2-xf4c-x3h3)
- The production dependency audit went from six findings to zero. The full audit still lists 17 inherited development-tooling findings. The runtime patch adds no findings to that list.
- Typecheck and both production builds passed. The exact Worker package graph passed after its generated fingerprints were refreshed. Request-time dashboard rendering, the production safety check, the 80 Worker asset checks and the native Worker abuse probe passed.
- The patch branch passed 108 focused tests. The integrated branch passed 2,530 Vitest tests with 53 skips.
- The Chromium and Firefox regression selection returned 51 first-pass results, one pass on retry and five Firefox skips for Chromium pixel comparisons. All five pixel references matched without regeneration. In the Firefox privacy-boundary case, the first attempt received HTTP 500 during a local Miniflare fetch error. The retry returned the expected 403 responses and verified that saved settings were preserved.

### Hosted preview

The signed-out Luminous Glass build is live at [preview.mykairos.me](https://preview.mykairos.me/). The standalone Cloudflare Worker is `kairos-preview`, version `0435c8a7-5f3e-4157-9d92-e1ded93ef2c5`, built from `2f7393d`.

The effective deployed `DB` binding matches `kairos-preview` and is distinct from production. The preview database was empty of account and provider data, and all eight migrations were verified after applying the six that were pending. The initial deployment used a dedicated preview hostname and two preview-only keys. Provider OAuth and Turnstile were unconfigured at that point.

Hosted checks returned HTTP 200 for the landing, legal and support pages, sign-in, health, and the Geist font. Calendar redirected to sign-in on the preview host. Guest access returned the themed 404. Chromium showed the landing at 375px and 1440px without horizontal overflow and confirmed both sign-in buttons were disabled. Public DNS and the browser's default resolver were verified.

The [hosted preview receipt](../../../artifacts/frontend-redesign/hosted-preview/receipt.json) and [mobile capture](../../../artifacts/frontend-redesign/hosted-preview/landing-375.png) record the deployed build. Live identity testing requires preview provider registrations and approved test accounts. Hosted calendar OAuth currently requires the production origin in [the callback origin check](../../../src/lib/calendar/local-oauth-origin.ts).

Verification ran on native Windows. The Kairos Docker verifier and Ubuntu WSL distro remained stopped.

### Hosted preview verification widget

The preview initially displayed the verification-unavailable state because Turnstile was unconfigured. It now uses a managed widget restricted to `preview.mykairos.me` and shows the widget on load in verification preview mode. Google and Microsoft sign-in remain disabled pending preview OAuth configuration. The initial production release used the interaction-only widget setting.

The initial widget release ran `3f41c6a` on Worker version `36e49264-d260-41a4-8c39-efad8c3097fc`. Hosted Chromium verified the compact widget at 375px and 1440px. [Initial widget receipt](../../../artifacts/frontend-redesign/hosted-preview/turnstile-receipt.json)

The responsive widget release runs `e69dd28` on Worker version `4338f42c-3b64-4e08-bcff-745bf6d9ce6d`. Turnstile uses its horizontal layout when the form has at least 300 CSS pixels of width and its compact layout below that threshold. Hosted Chromium and Firefox checked the frame at 320px, 375px, 768px and 1440px, including live resizing in both directions. The horizontal frame was 65px high. The compact frame was 150px by 140px. Both layouts fit the form above the disabled sign-in buttons. The focused auth tests, typecheck, Workers build and production safety check passed. [Chromium receipt](../../../artifacts/frontend-redesign/hosted-preview/turnstile-responsive-receipt.json) · [Firefox receipt](../../../artifacts/frontend-redesign/hosted-preview/turnstile-responsive-firefox-receipt.json) · [Mobile screenshot](../../../artifacts/frontend-redesign/hosted-preview/turnstile-responsive-375.png) · [Desktop screenshot](../../../artifacts/frontend-redesign/hosted-preview/turnstile-responsive-1440.png)

All 38 Chromium and Firefox sign-in tests passed on the final revision. The resize regression covers both widget sizes and verifies that the frame stays clear of both provider buttons.
