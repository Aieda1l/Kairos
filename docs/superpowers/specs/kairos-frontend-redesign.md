# Kairos frontend redesign

**Status** — Luminous Glass implemented for local review on `feat/kairos-luminous-glass`. See the [verification report](../reviews/kairos-frontend-verification.md). The implementation baseline is `origin/main` at `9318b51`, verified again during planning. The open Milestone 6 checkout is an older revision. See the [route and state audit](kairos-frontend-route-audit.md), [decision log](../../decisions/frontend-redesign.md), and [implementation plan](../plans/kairos-frontend-implementation.md).

## Product intent

Kairos helps students see the coursework that needs their attention across UW Canvas, Gradescope, and Ed. A visitor should understand that immediately. A returning student should be able to identify the next deadline, its course, and the reliability of the available status without opening a detail dialog. Guest and account modes should feel like the same product while making it obvious where data is saved and which actions are available.

The success criteria apply to six public routes, six account routes, five guest screens and their redirect, shared fallback states, and the Firefox popup. The scope includes existing loading, empty, success, error, partial, disabled, expired, and disconnected states. Any change to behavior at a provider, data, or security boundary requires explicit approval. The redesign carries forward the current release posture and avoids claims about unsupported institutions, provider access, grades, or continuous background freshness.

## Visual approaches

| Direction | What it would look like | Tradeoff |
| --- | --- | --- |
| **Luminous Glass** (recommended) | A deep indigo hero with a violet aurora, crisp typography, and a glass-framed product preview. A light or dark workspace uses the same rails, edges, and accents on solid reading surfaces. | Requires careful contrast checks on composed glass surfaces and disciplined use of blur. Keeps the most expressive effects in one controlled area. |
| **Editorial Minimalism** | A warm paper canvas, generous margins, expressive type, and a violet agenda column. The preview reads like a page from a student planner. | Offers high reading comfort and a quick render. Gives the logo's luminous violet less of a role and the homepage less visual depth. |
| **Agenda First** | A compact weekly planner with visible day columns, tighter typography, and source/status signals repeated across public and app screens. | Surfaces more dates at once on desktop. Adds density at the highest-emphasis points and leaves less room for long titles and recovery copy on phones. |

Luminous Glass gives the landing page a distinct look rooted in the existing mark. It keeps the everyday workspace centered on what the student needs to read and act on.

## Representative designs

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Landing | [1440px visual draft](assets/kairos-frontend-redesign/proposal-landing-1440.png) | [375px visual draft](assets/kairos-frontend-redesign/proposal-landing-375.png) |
| Upcoming | [1440px visual draft](assets/kairos-frontend-redesign/proposal-upcoming-1440.png) | [375px visual draft](assets/kairos-frontend-redesign/proposal-upcoming-375.png) |

The visual drafts use fictional coursework and system-font typography to show hierarchy, palette, and responsive composition. The layouts below capture the broader page structure and intended behavior.

### Landing page

```text
Desktop
┌─ Kairos ───────── How it works · Sources · Privacy ────── Open Kairos ┐
│                                                                      │
│ See what’s due.                  ┌─ Sample dashboard ─────────────┐  │
│ Across your courses.             │ Upcoming           Display TZ   │  │
│                                  │ Today                           │  │
│ Bring assignments from Canvas,   │ Lab report     Canvas   11:59pm │  │
│ Gradescope, and Ed into one      │ Problem set    Gradescope 4:00pm│  │
│ dashboard and see what’s due next.│ Tomorrow                        │  │
│                                  │ Reading check  Ed        9:00am │  │
│ [Sign in] [Try without an account]└────────────────────────────────┘  │
│        Midnight indigo field with a violet arc behind the preview    │
└──────────────────────────────────────────────────────────────────────┘
   Connect the sources you use → Review what’s due → Publish deadline copies
   Canvas · Gradescope · Ed        Google Calendar · Outlook · iCloud
   Guest and account storage · Bridge availability · Privacy · Support
   Final sign-in / guest CTA        Privacy · Terms · Support · Security
```

The composition uses a calm left reading area, one diagonal field of light, and a crisp sample on the right. The hero headline is set on two lines on wide screens, with mobile wrapping based on available width. The preview shows the redesigned deadline groups and source labels using deterministic fictional sample data. Its frame is glass and its rows are opaque. Mark it “Sample dashboard” and present the rows as readable content with no fake controls. Keep logos and text upright and legible at all sizes. The real application remains accessible through the existing links.

At 375px, show wordmark and Open Kairos first, then headline, copy, stacked or wrapped CTAs, and the sample below at native mobile type sizes. In-page “How it works” and “Sources” links can move below the hero or remain in a compact navigation menu. Reserve the preview area before motion runs. The guest CTA and corresponding copy follow the existing feature gate. Keep `Open Kairos` routed to `/upcoming`, sign-in routed to `/sign-in?returnTo=/upcoming`, and guest entry routed to `/guest/upcoming`. Public copy preserves UW-first/independent status, actual bridge distribution, active-development messaging, data boundaries, and the distinction between coursework reads and optional calendar publishing. Explain iCloud's existing calendar requirement in its setup context.

### Upcoming workspace

```text
Desktop
┌─ Kairos ────────┬─ Upcoming ─────────────────────────── [Sync All] ┐
│ Upcoming  ●    │ Timezone America/Los_Angeles                     │
│ Calendar       │ [Search by assignment or course] [Course] [Source]│
│ All Assignments│                                                  │
│                 │ ▾ Overdue · 1                                    │
│ Sources        │ ┌ Lab report             Canvas   8:00 PM        │
│ Settings       │ │ CHEM 142               Status unavailable  ↗   │
│                 │ └                                                │
│                 │ ▾ Today · 2                                      │
│                 │ ┌ Problem set            Gradescope  4:00 PM    │
│ Appearance     │ │ CSE 331                 Not submitted      ↗   │
│ Sign out       │ └                                                │
└─────────────────┴──────────────────────────────────────────────────┘
```

Use this visual order for each row on small screens as well. Title and course lead, followed by due information, source, and source-reported state. Give the external link its own hit target. Let long titles wrap and preserve source attribution and status text on mobile. Keep the existing deadline group order, defaults, and independent collapse behavior. Keep explicit manual sync results adjacent to the sync control, including existing guest per-stage success counts and account Ed success. Put warnings and action-required recovery above the assignment list. Where a provider already exposes both timestamps, distinguish the last successful check from the latest attempt. Keep unavailable timestamps out of the UI and link to Sources for provider detail. Distinguish no imported coursework, no upcoming coursework, and a filtered list with zero matches. Use a context-appropriate source link or clear-filters action.

Account and guest modes share row, filter, detail, and navigation presentation. Guest shows “Guest mode · Saved in this browser,” uses `/guest/*` routes, and retains the existing Use an account entry. Account mode retains Sign out in expanded, collapsed, and mobile navigation. On narrow layouts use a compact header and accessible navigation sheet, with the current destination apparent before opening it.

## Design system

The [existing icon](../../../public/icon.png) supplies three anchors sampled from the asset: indigo `#1B1A36`, violet `#9044FB`, and lavender `#E8DBFB`. Use these for the brand and atmospheric layers. Choose WCAG-appropriate variants for text and controls. The palette below is proposed and will be measured on the rendered surfaces.

| Semantic role | Light | Dark |
| --- | --- | --- |
| Canvas / base | `#F8F7FC` | `#14111E` |
| Opaque surface / secondary surface | `#FFFFFF` / `#F1EDF8` | `#1D192B` / `#292238` |
| Text / muted text | `#181421` / `#585169` | `#F7F4FC` / `#BEB5CD` |
| Primary fill / on-primary | `#6325CC` / `#FFFFFF` | `#BB9AFF` / `#221133` |
| Primary hover / accent foreground | `#501CAD` / `#5C23BA` | `#CAAFFF` / `#D4BFFF` |
| Accent surface | `#EFE6FF` | `#36224D` |
| Decorative border / control boundary | `#DFD7EB` / `#857997` | `#3C3350` / `#9385A9` |
| Focus ring | `#6D28D9` | `#C4A6FF` |
| Danger / warning / success text on neutral surfaces | `#A2233A` / `#7A480A` / `#176349` | `#FFADB9` / `#FFD08C` / `#89DEBD` |

Use CSS variables for primitive brand values, mapped semantic tokens, and a small number of component tokens. Maintain existing variable aliases during conversion. Provide independent border, background, and foreground tokens for statuses, including neutral unavailable, submitted, graded, excused, attention, and late/missing flags. Use labeled source badges that remain recognizable without their color. Buttons, inputs, disabled states, affirmative status messages, alerts, and skeletons share their respective primitives across modes.

Propose self-hosted Geist for headings and body, with system fallback, tabular numerals for dates and counts, and 16px body text. Use a 40–76px fluid marketing H1 with close leading, 28–36px workspace headings, 18–22px section headings, and 14–16px metadata. Use a 4px spacing base, 16px mobile and 24–40px wider gutters, 12px control radii, and 16–24px panels. Keep prose at about 68 characters per line. The marketing composition can span about 1280px, with wider working space for the month calendar and a bounded measure for forms and legal content. These are proposed design choices.

Use translucent navigation and selected framing panels with a solid fallback and a modest, static 8–12px blur when supported. In the workspace, start with the desktop rail, mobile header, and a compact secondary sync or freshness surface where it has useful content. Keep actionable errors and detailed sync outcomes on solid layers. Keep assignment lists, calendar cells, credentials, setup cards, forms, and dialogs solid. Keep shadows faint in the workspace and more pronounced around the marketing preview. Use one finite atmospheric entrance and a small transform or opacity reveal for the preview. CSS handles the initial motion and 120–200ms interactions. Consider Motion only if a tested interaction warrants it and record the reason before adding it. Reduced motion immediately shows each final state. Essential content and actions are present independently of motion, pointer precision, blur, or animated scroll.

Use the same light and dark tokens for public pages, sign-in, help, guest and account views, and fallbacks. Propose a single root appearance provider with the current browser preference and system default. Verify the provider widget, route transitions, and server-rendered appearance before retiring nested wrappers. Keep the hero artwork indigo in both theme variants. The Firefox popup follows OS/browser appearance through CSS.

## Screen and component strategy

- **Shells and boundaries** — Keep the existing account and guest layouts and providers. Reuse presentation for navigation items, active links, page headers, help and status surfaces, and the mobile sheet. Use `aria-current`, meaningful page titles, a skip link, and visible focus. Keep the exact protected redirect and onboarding routing. Give dashboard loading and retry, guest storage recovery, and the existing 404 behavior a cohesive presentation.
- **Assignments and calendar** — Share filter and homework presentation while preserving guest persistence and account filter behavior. Keep the desktop assignments table semantic, with sort and count above it, and use a readable alternative layout where content is constrained. Switch calendar density using available content width. Wide layouts show the existing Sunday-first month and assignment buttons. Narrow layouts retain month navigation and use a compact month selector with a dated agenda below. Start with the visible month's chronological dates so every assignment remains reachable, with an optional day selection and a way back to the month list. Keep time zone, exact deadlines, unresolved/resolved distinctions, existing bucket boundaries, and the same details and source links. Calendar controls are usable with keyboard and touch. Dialogs use an existing compatible accessible primitive or the native dialog after browser and focus tests, with initial focus, trapping, Escape, and trigger restoration. Preserve the existing close and source-link actions.
- **Sources and calendars** — Separate coursework sources and calendar destinations into visible sections with direct in-page navigation. Use consistent provider card hierarchy with identity, access requirements, connection state, primary next action, and an adjacent recovery message. Keep important instructions adjacent to the action they govern. Preserve account save/recovery and guest remember/forget behavior, and keep connected, syncing, partial, stale, error, and disconnected distinct. Preserve automatic refresh intervals, supported browser variation, course selection, draft lifecycle, retry, and disclosures. Keep Remove generated events, Disconnect, account deletion, and guest local-data actions distinct. Retain existing confirmation behavior and exact consequences. Style recovery rendered on Sources and Onboarding after an OAuth return. Preserve the HTTP response contracts for direct callback failures, including missing or expired state.
- **Sign-in and onboarding** — Use one opaque, narrow panel with first-class buttons for Google and Microsoft. Reserve the existing verification widget space at 375px and style pending, expiry, unavailable, denied, and retry states around the existing widget. Keep provider security transport and signed-in redirects. Present onboarding as a focused page with current step, progress, existing optional choices, Back, Continue, Skip, Save for later, resume, and finish. Maintain warnings, revision-conflict recovery, OAuth return and private draft steps. Setup reuses the provider cards rather than creating parallel client workflows.
- **Settings, legal, and extension** — Lay out guest preferences and local-data tools and account preferences, diagnostics, setup links, and danger controls in mode-appropriate sections. Preserve legal copy, contact paths, policy links, anchors, and provider disclosures across Privacy, Terms, Support, and Security. Keep the Firefox popup compact with legible Canvas and Gradescope detection and a version label. The Chromium development build currently has a toolbar action with no popup, so the redesign covers its in-app guidance and assets used by the shared experience.

## Architecture and sequencing

Maintain App Router, React, TypeScript, Tailwind CSS, `next-themes`, Lucide, and the current Next.js-compatible vinext/Cloudflare Workers build. Keep server page data acquisition and client interaction ownership in their current layers. Extend `src/components/ui` and narrowly scoped shared components. The only data changes within presentation are deriving display from existing safe props and rendering their existing results. Reuse assignment view components and retain separate guest and account providers. Keep guest parser workers and sync admission, account tenancy and Auth.js boundaries, provider OAuth, API contracts, extension protocol and origins, and production configuration intact. Presentation may group and label controls without adding data requests or extending provider permissions.

| Milestone | Verifiable outcome |
| --- | --- |
| Foundation | Token mappings, typography, solid/glass surfaces, keyboard-safe dialogs/sheets, and status primitives run in both themes and both runtime builds. |
| Vertical slice | Production home hero and account/guest Upcoming show the same design language using the real entry and assignment flows. Capture fixture-backed desktop and mobile examples before expanding. |
| Shell and coursework | Finish both shells, navigation, filters, groups, list/table layouts, calendar month and agenda, and assignment detail. Verify routes, breakpoints, keyboard, date boundaries, and resolved/unknown states. |
| Connections and onboarding | Complete sign-in, verification, account onboarding, guest verification, source recovery, all provider cards, outbound calendar destinations, and browser guidance. Run existing provider/bridge fixtures. |
| Settings and supporting surfaces | Finish account and guest settings, backups and destructive actions, public legal/help pages, shared fallbacks, and the Firefox popup. Verify interaction, labels, and provider consequences. |
| Final review | Review all rendered routes and meaningful states, address independent critique, and record the final build, test, accessibility, and screenshot evidence. |

The [implementation plan](../plans/kairos-frontend-implementation.md) defines file ownership, dependencies, test-first steps, and commands.

## Acceptance and evidence

- Verify the complete route matrix on clean local fixtures, including signed-out redirects, guest flag off, onboarding in progress and deferred, empty and populated guest/account data, loading and recovery, and disabled states. Check provider consent and calendar consequences with the existing legitimate fixtures. Record any real provider smoke separately when authorized accounts are available.
- Capture rendered states at 375px, 768px, and 1440px, around the navigation and table/calendar transitions, and at 320px for reflow. Include light and dark, long titles, calendar crowding, empty and overloaded months, disabled blur, reduced motion, and failure/retry. No loss of essential data, page overflow, or obscured focus at supported widths. Avoid meaningful text clipped by fixed-height containers.
- Verify [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/) with axe and manual keyboard, focus, contrast, text resize, announcements, and challenge-widget usability checks. Target 44px hits for most controls with at least WCAG 2.2 AA sizing or spacing everywhere. Measure 4.5:1 normal text and 3:1 large text and essential non-text contrast on final composite surfaces.
- Run scoped regression tests during each slice. Run Vitest, ESLint, typecheck, Next and vinext builds, Chromium and Firefox Playwright, applicable extension package checks, and the existing privacy, deployment, and tenant checks before completion. Inspect browser console and first-party request failures. Run axe and compare reviewed screenshots in a reproducible browser configuration. Final evidence must name the revision, commands, outcomes, captures, and remaining limitations.
