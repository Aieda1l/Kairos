# Task 12 report

## Outcome

- Added the shared `PublicDocument` reading frame using `Surface`, `PageHeading`, and `PublicFooter`; Privacy, Terms, Support, and Security retain their policy copy, links, contacts, headings, and section IDs.
- Added the normal App Router `not-found.tsx`, readable dashboard loading/error surfaces, and a compact system light/dark Firefox popup without changing its IDs, packaged script, logic, dependencies, or permissions.
- Added component, popup, anchor-preservation, and Chromium/Firefox Playwright 404 assertions. Browser execution and visual capture remain assigned to the root task.

## TDD evidence

- RED: the targeted command failed in 6 expected assertions: four pages lacked the shared home/footer frame, loading lacked a status role, and the popup lacked its brand icon.
- GREEN: `npm test -- tests/component/public-pages.test.tsx tests/component/public-beta-pages.test.tsx tests/component/dashboard-states.test.tsx extension/firefox/tests/popup.test.ts` — 4 files, 21 tests passed.

## Verification

- `npm run typecheck` — passed.
- Scoped ESLint and `git diff --check` — passed.
- `npm run build:extension` — passed.
- `npm run lint:extension` — 0 errors, notices, or warnings.
- `npm run package:extension` — generated both unsigned 0.5.0 packages.
- `npm run verify:chromium-extension` — PASS.
- Full `npm test` — 219 files passed, 2 skipped; 2 unrelated failures: `guest-views.test.tsx` expects an exact substring now combined with `Guest mode ·`, and `guest-hosted-package.test.ts` hit Windows `EPERM` renaming its temporary junction fixture.
