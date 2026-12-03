# Kairos Frontend Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the approved Luminous Glass design across the public, account, and guest experiences and the Firefox popup while preserving current user workflows.

**Architecture:** Keep App Router and vinext/Cloudflare Workers entry points, middleware, repositories, and provider ownership. Share semantic tokens, navigation presentation, and coursework views across guest and account, with the current providers serving each mode. The landing sample uses the same visual primitives with public fictional data and no account queries.

**Tech Stack:** React 19, TypeScript, Tailwind 4, CSS variables, `next-themes`, Lucide, native dialog, Geist Sans, Vitest, Playwright Chromium/Firefox and development-only axe.

**Spec:** [Luminous Glass design](../specs/kairos-frontend-redesign.md), [route and state audit](../specs/kairos-frontend-route-audit.md), [decision log](../../decisions/frontend-redesign.md).

## Global constraints

- Start from `origin/main` at `9318b512ad5f1e199ed2047bda09b4a1927825e8`, or its current descendant after rechecking the audited routes. Isolate execution in a new branch/worktree from mainline. Carry over this plan, the spec, the audit, the decisions and the four visual drafts as a docs-only commit.
- Preserve public and protected URLs, the guest flag, Auth.js and Turnstile contracts, provider OAuth callbacks and scopes, server data and permissions, guest worker and storage behavior, sync timing, consent, and destructive action semantics. Keep both Next compatibility and vinext builds.
- Use existing primitives and CSS initially. Add one local Geist Sans variable WOFF2 and its license. The only planned dependency addition is `@axe-core/playwright` in dev dependencies. Native dialog is the starting point for keyboard-safe overlays. Use a specific compatible primitive if browser checks show an unmet requirement.
- Use the design's semantic palette, 4px spacing, 12px control radii, normal text contrast 4.5:1, large text and essential non-text contrast 3:1. Target 44px controls and at least WCAG 2.2 AA target sizing or spacing. Use solid fallbacks for glass and final visual states for reduced motion.
- Validate at 375px, 768px, and 1440px, plus 320px and around transitions. Use fixture accounts and non-sensitive samples. Record real provider acceptance separately when authorized accounts are available.
- Leave intentional wording and contract tests intact. Where layout or approved copy changes exact locators, migrate the locator and keep its original behavior assertion. Run RED, verify the expected failure, implement, run GREEN, then run the affected regression tests and review the scoped diff before each commit. Commands below run from the worktree root, with `npm.cmd` / `npx.cmd` in PowerShell when required.

## Review focus

| Input or failure | Required observation | Task |
| --- | --- | --- |
| Guest flag off / account deep link opened signed out | Guest path 404 and no guest CTA. Account sign-in retains the exact validated path. | 2, 8, 13 |
| Detail trigger removed or viewport switches during close | Focus returns to the trigger when present and otherwise to the current assignment view. Hidden responsive controls never receive focus. | 3, 6, 7 |
| Deadline crosses midnight or daylight-saving offset in a different time zone | The agenda and grid use the same deadline bucket and show the exact saved time. A month with no deadlines has an explanation. | 7 |
| Source failure after a previous success | Prior coursework remains visible. Results distinguish failed or partial attempt and last success. | 4, 9, 10 |
| Guest dataset replaced or confirmation canceled | Existing stale work and draft protection carries through. Cancel restores focus and retains the same dataset. | 9, 11 |

## File ownership and order

| Phase | Owners | Dependency |
| --- | --- | --- |
| Foundation | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/theme-provider.tsx`, `src/components/ui/`, `public/fonts/` | Mainline baseline |
| Vertical slice | `src/features/marketing/`, `src/app/page.tsx`, shared overlays, `src/features/assignments/assignment-explorer.tsx`, rendering parts of `src/features/sync/` and `src/features/guest/` | Foundation for public; overlays for Upcoming |
| Shell and coursework | `src/components/app-*`, `src/components/mobile-nav.tsx`, `src/features/guest/guest-shell.tsx`, assignment table/calendar/detail and five route wrappers | Vertical slice |
| Auth and integrations | `/sign-in`, `/onboarding`, both Sources routes, `src/features/auth/`, `onboarding/`, `sources/`, `recovery/`, guest source UI | Foundation and shell |
| Supporting surfaces | Settings, guest backup, public reading pages, fallback states, Firefox popup | Foundation and shell |
| Final review | Existing CI workflow commands, `tests/e2e/frontend-visual.spec.ts`, `tests/e2e/frontend-a11y.spec.ts`, execution evidence in this file | All slices |

### Task 1 — Tokens, typography, and theme ownership

**Files:** Modify `src/app/globals.css`, `src/app/layout.tsx`, `src/app/(dashboard)/layout.tsx`, `src/app/guest/layout.tsx`, `src/components/theme-provider.tsx`, `src/components/ui/{alert,badge,button,input,label,select,skeleton,table}.tsx`. Create `public/fonts/geist-sans-variable.woff2`, `public/fonts/geist-OFL.txt`, `src/components/ui/surface.tsx`, `tests/component/surface.test.tsx` and `tests/e2e/frontend-theme.spec.ts`. Modify `playwright.config.ts` to register the theme test in Chromium and Firefox.

**Interfaces:** `Surface({variant?: 'solid'|'muted'|'glass', ...props}: ComponentPropsWithoutRef<'div'> & {variant?: 'solid'|'muted'|'glass'})`. `ThemeProvider({children}: {children: ReactNode})` stays the public export. CSS uses `--background`, `--surface`, `--surface-muted`, `--foreground`, `--muted`, `--border`, `--control-border`, `--accent`, `--accent-hover`, `--accent-foreground`, `--accent-surface`, `--accent-text`, `--focus-ring`, effect and status tokens. Existing variable names remain usable during conversion.

- [ ] Extend the component foundation with assertions `expect(panel).toHaveAttribute('data-surface','glass')` and `expect(defaultPanel).toHaveAttribute('data-surface','solid')`. In the browser test, set dark through the appearance control in the Settings main landmark and assert dark applies after navigation to `/privacy` and `/guest/settings`, then assert a fresh browser context follows `colorScheme: 'light'`.
- [ ] Run `npm test -- tests/component/surface.test.tsx` and `npx playwright test frontend-theme`. Expect the new primitive import and cross-route theme checks to fail at baseline.
- [ ] Implement the spec's exact token table and semantic variants, move the existing appearance provider to root, and keep its storage key and system default. Vendor the official Geist Sans variable WOFF2 and SIL OFL alongside it. Use `@font-face` with `font-display: swap` and system fallback. Use a solid glass fallback plus `@supports` and static 10px blur. Preserve labels, variants and ref behavior in current primitives. Reduced motion disables skeleton pulsing and optional transitions.
- [ ] Rerun the targeted commands and `npm run typecheck`. Verify public/guest/dashboard theme continuity, Firefox support, and a successful first-party font request. Commit the foundation files and tests.

### Task 2 — Landing hero and public product story

**Files:** Modify `src/app/page.tsx`, `tests/component/public-pages.test.tsx`, `tests/component/public-beta-pages.test.tsx`. Create `src/features/marketing/landing-page.tsx`, `src/features/marketing/dashboard-preview.tsx`, `src/features/marketing/landing.css`, `src/components/public-footer.tsx`.

**Interfaces:** `LandingPage({guestEnabled}: {guestEnabled: boolean})`, `DashboardPreview(): ReactElement`, `PublicFooter(): ReactElement`. `HomePage` reads `getGuestEnabled()` and retains route metadata. Footer owns the four legal and contact paths.

- [ ] Change the home assertion to `getByRole('heading', {level: 1, name: /See what.s due/})`. Assert the labeled sample contains real source names and no interactive preview controls. Assert `/sign-in?returnTo=/upcoming`, `/upcoming`, and all four footer links. Toggle the `getGuestEnabled` mock and assert `/guest/upcoming` is present only when enabled.
- [ ] Run `npm test -- tests/component/public-pages.test.tsx tests/component/public-beta-pages.test.tsx`. Expect the new headline and sample assertions to fail.
- [ ] Implement the desktop and mobile compositions from the draft. Add the three-step workflow, source and calendar distinctions, trust and development posture, Mozilla link, final CTA, and shared footer. Use a CSS aurora with one finite entrance, static fallback, and no focusable elements in the sample. Keep provider links and disclosures. Reserve the preview's space and use shielded opaque regions behind sample data.
- [ ] Rerun the targeted tests and render `/` at 375, 768 and 1440px and in reduced motion. Capture desktop/mobile hero with no overflow or movement needed to read the page. Commit landing and public footer.

### Task 3 — Accessible shared dialog and sheet

**Files:** Create `src/components/ui/modal.tsx`, `tests/e2e/frontend-navigation.spec.ts`. Modify `src/components/ui/dialog.tsx`, `src/components/ui/sheet.tsx`, `src/features/assignments/assignment-detail-dialog.tsx`, `tests/component/assignment-detail.test.tsx`, `playwright.config.ts`. Register the new spec in both projects. If jsdom lacks native dialog methods, add an explicit conditional shim in `vitest.setup.ts` for component rendering only.

**Interfaces:** `Modal({open,onClose,labelledBy,label,variant,children}: {open:boolean; onClose:()=>void; labelledBy?:string; label?:string; variant:'dialog'|'sheet'; children:ReactNode})`. Preserve `Dialog({open,onClose,title,children})` and `Sheet({open,onClose,children})`. Initial focus uses the close button or first action. The browser owns inertness and modal top layer. Use stable per-title IDs.

- [ ] Add browser assertions with the existing Canvas fixture. Open an assignment through its named button, assert focus starts inside `dialog`, tab and Shift+Tab across both ends, press Escape and assert `await expect(trigger).toBeFocused()`. Add close-button and backdrop close with the same restoration, and mobile sheet initial focus and Escape. The test must wait for interactive hydration.
- [ ] Run `npx playwright test frontend-navigation`. Expect the recorded focus restoration failure and missing modal focus handling in the current sheet.
- [ ] Implement a controlled native dialog using `showModal()` and a consistent close path for Escape, backdrop, and buttons. Restore focus to the connected invoking element when possible. Fall back to the current view's focusable main landmark if the trigger has disappeared. Keep modal content scrollable and focus visible at 375px. Avoid using `window` before client mount. Keep drawer and detail API contracts.
- [ ] Rerun both browser projects and `npm test -- tests/component/assignment-detail.test.tsx tests/component/app-shell.test.tsx`. Expect pass on initial focus, trapping, Escape and restoration. Commit the shared overlay work.

### Task 4 — Account and guest Upcoming vertical slice

**Files:** Modify `src/app/(dashboard)/upcoming/page.tsx`, `src/features/guest/guest-views.tsx`, `src/features/assignments/{assignment-explorer,assignment-filter-bar,assignment-list,assignment-row,assignment-status-badge,source-badge}.tsx`, `src/features/sync/connected-source-sync-controls.tsx`, `src/features/guest/guest-sync-controls.tsx`, `tests/component/{upcoming,guest-views,sync-all-ed-feedback,guest-sync-controls}.test.tsx`. Create `src/components/ui/page-heading.tsx`, `src/components/ui/empty-state.tsx` and `src/features/assignments/assignment-row-content.tsx`.

**Interfaces:** `PageHeading({title,description,actions}: {title:string; description?:ReactNode; actions?:ReactNode})`, `EmptyState({title,description,action}: {title:string; description?:ReactNode; action?:ReactNode})`, `AssignmentRowContent({assignment,timeZone}: {assignment:Assignment; timeZone:string})` renders noninteractive title/course/date/source/status/grade metadata for responsive rows. Keep the `AssignmentExplorer` props and behavior, including controlled guest filters and mode-specific sync controls.

- [ ] Add cases `expect(getByRole('heading',{name:'No matching assignments'})).toBeVisible()` after a zero-match search and `expect(getByRole('heading',{name:'Nothing upcoming'})).toBeVisible()` with resolved-only data. Assert `Clear filters` submits the shared empty filters to the guest callback. Assert the no-import guest action stays `/guest/sources`, two same-title sources remain independent, and the existing Ed and guest per-stage results stay visible after sync.
- [ ] Run `npm test -- tests/component/upcoming.test.tsx tests/component/guest-views.test.tsx tests/component/guest-sync-controls.test.tsx tests/component/sync-all-ed-feedback.test.tsx`. Expect the new empty-state assertions to fail.
- [ ] Implement the proposed Upcoming view and shared sections. Preserve date grouping, collapse IDs, group counts, ordering, filters, source URLs, statuses and grade fidelity. Add tiered empty states and mode-appropriate actions. Use opaque rows and a glass secondary sync surface where content warrants it. Keep success details, errors, pending actions and recovery near the respective control. Reuse `formatDueDate` and existing source state presentation.
- [ ] Rerun targeted tests and `npx playwright test canvas-onboarding guest-views sync-all-recovery`. Capture home and populated/empty Upcoming for guest and account at 375px and 1440px. Compare layout, readability, and complete flow against the approved spec. Fix material findings before widening the rollout. Commit the vertical slice.

### Task 5 — Account and guest navigation shells

**Files:** Modify `src/components/{app-shell,app-sidebar,mobile-nav,theme-toggle}.tsx`, `src/features/guest/guest-shell.tsx`, `tests/component/app-shell.test.tsx`, `tests/e2e/{frontend-navigation,guest-views,sign-out}.spec.ts`. Create `src/components/workspace-navigation.tsx`.

**Interfaces:** `type WorkspaceNavItem={href:string;label:string;icon:LucideIcon}`. Export `WorkspaceNavigation({items,label,onNavigate,collapsed}: {items:readonly WorkspaceNavItem[]; label:string; onNavigate?:()=>void; collapsed?:boolean})`. Shared presentation marks exact route `aria-current='page'`. `AppShell` stays under authenticated providers and `GuestShell` stays under guest providers.

- [ ] Add assertions for one visible `aria-current='page'` at `/calendar` and `/guest/calendar`, correct respective link destinations, skip link to a focusable main, non-obscured focus, and sign-out access in expanded, collapsed and mobile account navigation. In guest tests open the sheet before selecting a destination at 375px and keep the profile-isolation assertions.
- [ ] Run `npm test -- tests/component/app-shell.test.tsx` and `npx playwright test frontend-navigation guest-views sign-out`. Expect account active/skip behavior and the shared mobile guest assertions to fail.
- [ ] Implement desktop rail at 64rem (`1024px`) and compact header/sheet below. Apply glass to rail and mobile header, with opaque sheet content. Preserve the app shell's sidebar collapse. Keep guest mode and browser storage explicit and Use an account accessible. Preserve route changes and sign-out behavior and suppress redundant announcements during transitions.
- [ ] Rerun both projects. Inspect widths 375, 768, 1023, 1024, 1025 and 1440px. Verify keyboard targets and scroll behavior. Commit shell and navigation.

### Task 6 — All Assignments and details

**Files:** Modify `src/app/(dashboard)/assignments/page.tsx`, `src/features/guest/guest-views.tsx`, `src/features/assignments/{assignment-table,assignment-detail-dialog}.tsx`, `tests/component/{assignment-table,assignment-detail,ed-assignment-ui,gradescope-assignment-ui}.test.tsx`, `tests/e2e/frontend-navigation.spec.ts`.

**Interfaces:** Preserve `AssignmentTable` inputs for uncontrolled account and controlled/persistent guest filters and sort. Reuse `PageHeading`, `EmptyState`, `AssignmentRowContent`, `Dialog`. Detail keeps `assignment`, `timeZone`, `open`, `onClose`.

- [ ] Assert in the 375px browser layout that the visible row includes source, exact status and grade when present, retains a readable due date and opens details. Assert `getByRole('table')` is visible at 1440px, sort and count work, filtered-empty has a clear action, and source attribution, late due, missing/late flags and precise grade display match fixtures. In the component test rerender data with the open record removed and assert the dialog closes.
- [ ] Run `npm test -- tests/component/assignment-table.test.tsx tests/component/assignment-detail.test.tsx tests/component/ed-assignment-ui.test.tsx tests/component/gradescope-assignment-ui.test.tsx` and `npx playwright test frontend-navigation`. Expect the compact source/status and empty-state expectations to fail.
- [ ] Implement a real desktop table at a content width of 52rem or greater and complete compact rows below, with the inactive presentation hidden from layout and accessibility tree. Keep due/status sorting, text/course/source filters, optional fields and all detail actions. Style the opaque detail panel with labeled sections. Render the current assignment record by ID rather than a stale copied object.
- [ ] Rerun the targeted commands. At 768px verify a long title and date remain readable at default and 200% text size. At 1440px verify semantic table headers and status labels. Commit Assignments and details.

### Task 7 — Responsive month and agenda

**Files:** Modify `src/app/(dashboard)/calendar/page.tsx`, `src/features/guest/guest-views.tsx`, `src/features/assignments/assignment-calendar.tsx`, `tests/component/assignment-calendar.test.tsx`, `tests/e2e/frontend-navigation.spec.ts`. Create `src/features/assignments/assignment-calendar-agenda.tsx`.

**Interfaces:** Preserve `AssignmentCalendar({assignments,timeZone,initialMonth})`. `AssignmentCalendarAgenda({days,selectedDay,onSelectDay,onOpenAssignment}: {days:readonly {key:string;label:string;assignments:readonly Assignment[]}[];selectedDay:string|null;onSelectDay:(key:string|null)=>void;onOpenAssignment:(id:string)=>void})`. The parent owns the month, selected day and selected item; both presentations share the same timezone buckets.

- [ ] Extend the midnight fixture so `2026-10-05T06:59:00Z` renders on October 4 in Los Angeles and October 5 in Tokyo. Assert Los Angeles deadlines at `2026-11-01T08:30:00Z` and `2026-11-01T09:30:00Z` keep distinct `<time dateTime>` values and chronological order when the displayed hour repeats. At 375px assert the full long title in the month agenda, choose an empty day, select All dates and recover the assignment, then verify opening and closing detail from the agenda. At 1440px assert a Sunday-first month, the existing source-state distinctions, previous/next month, and resolved items still visible. Include an undated item and a month with no deadlines.
- [ ] Run `npm test -- tests/component/assignment-calendar.test.tsx` and `npx playwright test frontend-navigation canvas-onboarding`. Expect the existing app to fail the agenda interactions and empty-month messaging.
- [ ] Implement an opaque calendar switch at 48rem content width. Narrow month controls expose accessible date names and selected state, show a summary per date where it adds meaning, and retain a chronologically ordered All dates agenda by default. Reset date selection on month change. Use the selected timezone for default current month and all buckets. Keep optional `initialMonth` behavior tested and preserve event labels and detail actions.
- [ ] Rerun targeted tests. Inspect an overdue/resolved combination, a dense day, and empty months in both layouts. Commit Calendar.

### Task 8 — Sign-in and account onboarding

**Files:** Modify `src/app/sign-in/page.tsx`, `src/features/auth/auth-initiation-form.tsx`, `src/app/(dashboard)/onboarding/page.tsx`, `src/features/onboarding/{onboarding-wizard,firefox-setup-step}.tsx`, `tests/component/{auth-initiation-form,onboarding-wizard}.test.tsx`, `tests/e2e/{auth-initiation,first-run-onboarding,optional-onboarding}.spec.ts`. Use `src/components/ui/page-heading.tsx` and `surface.tsx`.

**Interfaces:** Preserve `AuthInitiationForm({siteKey, returnTo, action?})`, the existing Turnstile lifecycle and verification token, and `OnboardingWizard` props, step order and callbacks. The provider data and private-draft controller remain with the existing owners.

- [ ] Add browser layout checks at 375px for human verification, provider controls disabled before a valid fixture proof, failure and retry through the sanctioned fixture, requested deep link retention, and scrollable/reachable onboarding controls. Assert `aria-current='step'`, focus on step heading, skip to the next existing step and resume after Save for later. Keep denied Google consent and revision-conflict tests.
- [ ] Run `npm test -- tests/component/auth-initiation-form.test.tsx tests/component/onboarding-wizard.test.tsx` and `npx playwright test auth-initiation first-run-onboarding optional-onboarding`. Expect the new layout and step presentation checks to fail while the current auth contract tests continue to pass.
- [ ] Implement the opaque sign-in panel, verification status and reserved widget space; add a distinct unavailable state when there is no usable public widget configuration. Keep challenge action, proof handling, timeout/reset and exact provider submit values. Redesign the stepper with one focused heading and native controls while preserving progress, draft capture, all navigation choices and provider OAuth return.
- [ ] Rerun both projects. Capture sign-in at 375px with verification pending and recovered error, and active/deferred setup. Confirm no private fields appear in captures or response evidence. Commit sign-in and setup.

### Task 9 — Inbound sources, recovery, and guest verification

**Files:** Modify `src/app/(dashboard)/sources/page.tsx`, `src/features/sources/{canvas-source-card,gradescope-source-card,ed-source-card,source-status}.tsx`, `src/features/recovery/recovery-prompts.tsx`, `src/features/guest/{guest-sources,guest-source-cards,guest-verification}.tsx`, `tests/component/{canvas-source-card,gradescope-source-card,ed-source-card,source-status,recovery-prompts,guest-source-cards,guest-verification}.test.tsx`. Create `src/components/ui/connection-card.tsx`.

**Interfaces:** `ConnectionCard({title,description,status,children}: {title:string;description:ReactNode;status?:ReactNode;children:ReactNode})` renders one named solid section. Show source type, state, relevant timestamps, then setup or recovery controls. Keep form and provider hooks as-is.

- [ ] Assert a source card can show the prior successful timestamp and the latest partial/failure text simultaneously, and that a failed replacement retains accepted coursework. Assert guest remember starts unchecked, forget and disconnect remain separate, cancel restores the initiating control, and verification continues to support cancel and unavailable state. Assert the account Sources sections have targets for Coursework sources and Calendar destinations.
- [ ] Run `npm test -- tests/component/canvas-source-card.test.tsx tests/component/gradescope-source-card.test.tsx tests/component/ed-source-card.test.tsx tests/component/source-status.test.tsx tests/component/recovery-prompts.test.tsx tests/component/guest-source-cards.test.tsx tests/component/guest-verification.test.tsx`. Expect section navigation and state-hierarchy assertions to fail.
- [ ] Implement consistent provider card hierarchy and responsive forms. Retain private Canvas feed warnings, Firefox and supported Chromium guidance, Ed API token handling, selected courses, save/test/sync actions, last attempt/success, retry and disclosures. Keep guest admission, memory, cancellation, timeout and source-specific recovery intact. Store no new state outside the current mode provider.
- [ ] Rerun targeted tests and `npx playwright test canvas-onboarding ed-sync submission-status gradescope-sync guest-source-sync sync-all-recovery privacy-boundary`. Capture disconnected, saved, partial/error and provider guidance states. Commit inbound source presentation.

### Task 10 — Outbound calendar destinations

**Files:** Modify `src/features/sources/{calendar-destinations,google-calendar-card,microsoft-calendar-card,icloud-calendar-card}.tsx`, `tests/component/{calendar-destinations,sync-all-three-calendars}.test.tsx`, `tests/e2e/calendar-sync.spec.ts`. Reuse `ConnectionCard`; preserve provider methods and existing onboarding integration.

**Interfaces:** Preserve `CalendarDestinations` props including `beforeOAuth` and `returnTo`. Use stable `id='calendar-destinations'`, keep provider headings, and expose “Remove generated events” and “Disconnect” as distinct actions with existing effects.

- [ ] Assert each connected provider shows separate removal and disconnect actions in a named section. With iCloud fixtures, assert remove retains the connection, disconnect has no permission side effect, and changing Hide submitted invokes the existing reconciliation. Assert denied callback recovery continues to appear and prior success stays identifiable after failure.
- [ ] Run `npm test -- tests/component/calendar-destinations.test.tsx tests/component/calendar-provider.test.tsx tests/component/sync-all-three-calendars.test.tsx` and `npx playwright test calendar-sync first-run-onboarding`. Expect new hierarchy or accessible section assertions to fail before layout changes.
- [ ] Implement opaque provider sections with identity, consent requirements, status, responsive management actions, and adjacent warnings. Keep copy about iCloud's existing calendar and Google's permission scope. Keep the current post-action result, OAuth request/callback contracts and explicit boundary between account identity, source access, and calendar publishing.
- [ ] Rerun component and browser commands. Capture disconnected, connected, sync warning, and recovery using fixtures. Commit destination presentation.

### Task 11 — Account and guest Settings

**Files:** Modify `src/features/settings/{settings-content,timezone-control}.tsx`, `src/features/account/{delete-account-control,sign-out-control}.tsx`, `src/features/guest/{guest-settings,guest-backup-controls}.tsx`, `tests/component/{settings,timezone-control,guest-settings,guest-backup-controls}.test.tsx`, `tests/e2e/guest-backup.spec.ts`.

**Interfaces:** Reuse `PageHeading` and solid `Surface`. Preserve timezone input and validated IANA preference handling, `SignOutControl({compact?})`, and the guest backup APIs and lifecycle. Keep `DELETE` exact.

- [ ] Assert account Delete my account is disabled for `delete` and enabled for `DELETE`, with remote-event guidance visible. Assert guest import confirmation has accessible name and counts, cancel restores focus without replacing data, unreadable storage keeps recovery guidance, and the action to clear guest data remains separate from account deletion. Add 375px assertions for file input and action visibility.
- [ ] Run `npm test -- tests/component/settings.test.tsx tests/component/timezone-control.test.tsx tests/component/guest-settings.test.tsx tests/component/guest-backup-controls.test.tsx` and `npx playwright test guest-backup sign-out`. Expect new layout and presentation assertions to fail at baseline.
- [ ] Implement mode-specific groups with labels and status feedback. Keep account timezone, appearance, submission diagnostics and existing setup links. Keep guest timezone, import/export, replacement preview, cancel, recovery and clear; preserve data retention and ongoing-work retirement. Keep destructive actions below relevant warnings and use existing confirmation logic.
- [ ] Rerun target commands and `npx playwright test guest-lifecycle guest-isolation privacy-boundary`. Capture account and guest Settings, confirmation and unreadable/recovery fixtures. Commit Settings.

### Task 12 — Public information, loading/error, and Firefox popup

**Files:** Modify `src/app/{privacy,terms,support,security}/page.tsx`, `src/app/(dashboard)/{loading,error}.tsx`, `extension/firefox/popup.html`, `tests/component/{public-pages,public-beta-pages,dashboard-states}.test.tsx`, `tests/e2e/frontend-navigation.spec.ts`. Create `src/components/public-document.tsx`, `src/app/not-found.tsx`, `extension/firefox/tests/popup.test.ts`.

**Interfaces:** `PublicDocument({title,children}: {title:string;children:ReactNode})` composes visible brand/home and `PublicFooter`. `not-found.tsx` is the normal App Router fallback. The Firefox popup retains its `canvas-status`, `gradescope-status`, and `extension-version` DOM IDs and packaged `dist/popup.js` path.

- [ ] Assert public pages retain their existing headings, contacts, links, section ids and policy text. Add a Chrome/Firefox navigation assertion that `/kairos-frontend-test-missing` returns 404 and renders the themed Page not found heading. Assert dashboard error keeps Retry and Support and loading has a readable status. For the popup assert status targets, brand icon asset and initial checking text remain present.
- [ ] Run `npm test -- tests/component/public-pages.test.tsx tests/component/public-beta-pages.test.tsx tests/component/dashboard-states.test.tsx extension/firefox/tests/popup.test.ts`. Expect the new document layout and popup assertions to fail.
- [ ] Implement the shared reading layout, loading pattern, error retry and public fallback. Preserve generated status codes and links. Style the popup with CSS in the existing packaged HTML, current local icon and system light/dark, keeping its bundled script, logic and dependency boundaries.
- [ ] Rerun the tests and `npx playwright test frontend-navigation`. With the normal fixture server stopped, launch `npm run dev:vinext -- --host 127.0.0.1 --strictPort` on a separate temporary D1 fixture with `E2E_FIXTURES=1` and `KAIROS_GUEST_STORAGE_TEST=0`. Verify `/guest/upcoming` responds 404 and the homepage has no guest CTA. Run `npm run build:extension`, `npm run lint:extension`, `npm run package:extension`, and `npm run verify:chromium-extension`. Verify the icon and labels in the installed Firefox popup with and without provider tabs where browser access is available. Capture public narrow and wide pages and fallbacks. Commit supporting UI.

### Task 13 — Browser matrix, independent review, and release checks

**Files:** Modify `package.json`, `package-lock.json`, `playwright.config.ts` and this plan's execution record. Create `tests/e2e/frontend-a11y.spec.ts`, `tests/e2e/frontend-visual.spec.ts`, and `tests/e2e/fixtures/frontend-routes.ts`. Add only intentional comparison baselines under `tests/e2e/frontend-visual.spec.ts-snapshots/` if the pinned screenshot environment is used for repeat runs.

**Interfaces:** Define `publicRoutes`, `guestRoutes`, and `accountRoutes` as readonly arrays of `{path:string; heading:string}` in `frontend-routes.ts`. Use existing `prepareFixtureUser` and guest fixture helpers. Test all 18 audited entries, redirects, meaningful outcomes, and installed extension surface separately. Baseline captures use deterministic time/fixtures and hide local cursor animation, with stable browser/OS/font configuration.

- [ ] Add the axe integration with the resolved version recorded in the existing lockfile. Add axe tests at 375px and 1440px for public and account/guest critical journeys plus shared dialog, navigation and forms. Assert `expect(results.violations).toEqual([])` for applicable WCAG rules. Add Playwright visual comparisons for Landing and populated Upcoming at 375px and 1440px and Calendar agenda at 375px. Gate pixel comparisons to the dedicated, pinned screenshot environment to avoid treating platform rasterization as a product regression.
- [ ] Run `npx playwright test frontend-a11y frontend-visual`. Verify any rule failure and capture reviewed baseline images, then rerun comparisons in the same pinned browser/OS. Manually verify keyboard order, focus, text resizing, announcements and the challenge widget separately. Capture all audited screens at 375, 768 and 1440px across the available representative state matrix. Inspect 320px and immediately around navigation/calendar/table transitions. Include both themes, reduced motion, blur fallback, unavailable/denied data, crowded calendars, and long titles. Save review captures outside tracked files.
- [ ] Request independent UI critique and code review. Prioritize readability, keyboard behavior, purpose of glass, user-state correctness and endpoint/permission preservation. Fix material findings and rerun the affected checks and image comparisons. Inspect console errors and first-party network failures from the fixture flows. Keep logs and screenshots free of real identity and provider credentials.
- [ ] Run the complete release commands below. Record date, baseline and final revisions, command outcomes, screenshot locations, changed file groups, and manually verified or unavailable provider coverage. Commit verification files and record.

```text
npm test
npm run lint
npm run typecheck
npm run db:verify
npm run build:extension
npm run lint:extension
npm run package:extension
npm run verify:chromium-extension
npm run test:e2e
npm run build
npm run build:vinext
node scripts/verify-dynamic-dashboard-build.mjs
node scripts/verify-browser-guest-worker-assets.mjs
npm run verify:hosted
```

Use the exact checked-in `.github/workflows/milestone-2-ci.yml` environment for its additional workerd, browser worker, and privacy checks. Release evidence includes the absence of security boundary changes in `auth.ts`, `src/proxy.ts`, `src/app/api/`, `migrations/` and extension permissions, and continued passing of the existing behavioral, provider, guest lifecycle and tenant tests.

## Execution record

- Luminous Glass was approved and implemented on `feat/kairos-luminous-glass`. The verified code reference is `e9b14ba`. Scoped and whole-branch reviews produced changes to mobile layout, accessible descriptions, mode labels, credential wording and setup focus.
- The [verification report](../reviews/kairos-frontend-verification.md) records the exact browser and test outcomes, 70 screenshots, the changed-file inventory and the remaining production dependency gate.
- Discovery reference: `9318b512ad5f1e199ed2047bda09b4a1927825e8`. Browser evidence and baseline limitations are in the [route audit](../specs/kairos-frontend-route-audit.md#baseline-browser-observations).
