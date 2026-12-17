# Agent notes — Members portal, you had one job extension

Browser extension (MV3) for the MotionLab.Berlin Nexudus members portal. No
build step for the extension itself: `src/` is the unpacked extension.

## Commands

```bash
npm test                       # node --test tests/*.test.mjs  (no dependencies)
npm run notes                  # regenerate src/lib/release-notes.js from CHANGELOG.md
python3 scripts/make-icons.py  # regenerate src/icons/*.png
npm run build                  # dist/chrome, dist/*.zip, dist/safari Xcode project
npm run flyer                  # docs/flyer/flyer.{html,pdf}: 6 flyers per A4 sheet
python3 -m http.server 8765    # then open /tests/fixture.html
```

The flyer is not part of the extension: `scripts/make-flyer.mjs` renders
`scripts/flyer.template.html` (header, note, feature list, QR) into six tiles
on one A4 page and prints it with headless Chrome. The copy lives in the
`<!-- flyer:start --> … <!-- flyer:end -->` block in `docs/flyer.md` (heading,
`Note:`, `- **Feature** — detail` bullets, `URL:`); the script parses that block
and throws on a line it cannot read. The QR is regenerated from the `URL:` line
on every run with `qrencode -t SVG`, so it cannot drift from the link. Outputs
are gitignored. Chrome is looked up in `/Applications`, `~/Applications` and
`~/Casks`; `CHROME_PATH` overrides that.

Run `npm test` after changing anything in `src/lib/`. After changing
`content.js` behaviour, also check the fixture in a browser. The script passes
the test files explicitly because Node 22 (what CI runs) resolves a bare
directory argument as a module path instead of discovering tests in it.

## Versioning

- The version lives in `package.json` and `src/manifest.json`; `npm test` fails
  if they differ or if `CHANGELOG.md` has no released entry matching it.
- Every user-visible change adds a bullet under `## [Unreleased]` in
  `CHANGELOG.md` (Added / Changed / Fixed / Removed, Keep a Changelog format).
  Each release also carries a `**Summary**` bullet list right after its
  heading — the short member-facing version the release-notes page highlights
  and the after-update dialog reads. Write it as the release shapes up, not at
  release time.
- `src/lib/release-notes.js` is generated from the changelog (`npm run notes`)
  and committed; `tests/release-notes.test.mjs` fails when it drifts, and the
  newest release must have a non-empty summary.
- To release, move those bullets into a new `## [x.y.z] - YYYY-MM-DD` section
  and bump both files. Semver: patch = fix, minor = new feature or setting,
  major = something that breaks existing installs (renamed storage keys, new
  host permissions, a different manifest identity).
- Then push a `v<version>` tag. `.github/workflows/release.yml` fails when the
  tag disagrees with `src/manifest.json`, runs `npm test`, builds on Linux and
  attaches `dist/members-portal-you-had-one-job-<version>.zip` to a GitHub release, with the
  matching changelog section as the body. That zip is the *load unpacked*
  channel; the Web Store (public or unlisted) stays the only auto-updating one
  for Windows and macOS.
- Upload the release asset to the Web Store, not a local `dist/*.zip` (that is
  gitignored and rebuilt on every `npm run build`). The dashboard has no
  version control of its own: a submission must be a version above the
  published one, so the tag has to exist before the upload.

## Chrome Web Store

`CHROMEWEBSTORE.md` is the source of truth for the store presence: listing copy,
single purpose, screenshots, per-permission justifications, the data use
disclosure, the reviewer notes and the version history. Update it in the same
commit as any change it describes:

- manifest `name` / `description` → the listing copy (description ≤ 132 chars,
  and it must match the store short description);
- `permissions`, `host_permissions` or `optional_host_permissions` → the
  justification table, one specific reason per entry;
- data handling (new storage key, new endpoint, new stored field) → the privacy
  table *and* `docs/privacy.md`, which is the page the policy URL points at;
- new version → a row in the version history.

`docs/privacy.md` is published by GitHub Pages from `docs/`; the URL in
`CHROMEWEBSTORE.md` must load before a submission, since a 404 there is an
automatic rejection. The extension itself stays out of the zip — `scripts/build.sh`
copies `src/` only, so store docs and screenshots never ship.

`CHROMEWEBSTORE.md` is committed (it is the record of what was submitted and
why), but the repo is public: never write the reviewer test account's password
into it or into any other tracked file. Credentials are typed into the
dashboard's notes field and, if they need to live on disk, into
`CHROMEWEBSTORE.local.md`, which is gitignored.

## Layout

- `src/manifest.json` — MV3 manifest; content scripts load `lib/config.js`,
  `lib/url.js`, `lib/keyboard-shortcuts.js`, `lib/resource-picker.js`,
  `lib/groups.js`, `lib/overview.js`, `lib/stats.js`, `lib/weekgrid.js`,
  `lib/radar.js`, `lib/booking-dialog.js`, `lib/overview-view.js`,
  `lib/stats-view.js`, `lib/weekgrid-view.js`, `lib/radar-view.js`,
  `lib/tour.js`, `lib/release-notes.js` and `lib/release-notes-view.js`
  **before** `content.js` (classic scripts, shared via `globalThis`).
- `src/lib/config.js` — all tunables (labels, API host, type slugs, cache TTL).
- `src/lib/url.js` — booking URL parsing/rewriting and resource image URLs;
  used by both worlds.
- `src/lib/groups.js` — API payload → menu model (grouping, ordering, labels,
  resource allocations and image metadata).
- `src/lib/resource-picker.js` — fuzzy-search picker UI; the host supplies items
  and handlers, with Pin/Unpin as a footer action outside listbox options.
- `src/lib/overview.js` — bookings/events/Luma payloads → pinned-overview model
  and personal-bookings model (day sections, timestamp parsing, icons); loaded
  by the page and the tests.
- `src/lib/stats.js` — bookings → resource-statistics model (periods, month
  keys, day/hour buckets, colour bands, heatmap weeks) and the single-resource
  availability grid (`dayGrid`, `dayGridRange`); pure, loaded by the content
  script and the tests.
- `src/lib/luma.js` — Luma public API helpers (source parsing, list/event URLs,
  ProseMirror description flattening); loaded by the background worker and the
  tests, never by the page.
- `src/lib/weekgrid.js` — bookings → category week grid model (Monday-aligned
  week, per-day per-resource blocks, hour window, own/linked/reserved flags,
  Luma bands) plus `slotAt` (what a click on a column means); pure, loaded by
  the content script and the tests.
- `src/lib/radar.js` — the "Where is Paul?" model: Paul leads a boids crowd
  (separation, alignment, cohesion, neighbour-following) around a disc or a
  rectangle; seeded and pure, loaded by the content script and the tests.
- `src/lib/booking-dialog.js` — the booking and cancel dialogs as
  `OneJobBookingDialog.create(host)`; shared by the overview and the week view.
- `src/lib/weekgrid-view.js` — the category week view UI as
  `OneJobWeekGridView.mount(root, { scope })`; only mounted in the overlay.
- `src/lib/radar-view.js` — the radar UI as `OneJobRadarView.mount(root)`: the
  scope, dots, sweep, legend, the Scope and Circle/Full switches and the rAF
  loop; only mounted in the overlay.
- `src/lib/overview-view.js` — the overview UI (shell, fetching, rendering) as
  `OneJobOverviewView.mount(root, { variant: "page" | "panel" })`; shared by the
  standalone page and the in-portal overlay.
- `src/lib/stats-view.js` — the resource-statistics UI (periods, month fetching,
  cache, heatmap, charts, resource grid) as `OneJobStatsView.mount(root)`; only
  mounted in the in-portal overlay.
- `src/lib/tour.js` — the first-run feature tour's card, steps and geometry
  (`OneJobTour.start` / `place` / `center`); loaded by the content script and the
  tests, never by the page.
- `src/lib/release-notes.js` — the release notes as data, **generated** from
  `CHANGELOG.md` by `scripts/make-release-notes.mjs` (do not edit); exposes
  `OneJobReleaseNotes`.
- `src/lib/release-notes-view.js` — hand-written release-notes UI:
  `OneJobReleaseNotesView.mountPage` for the standalone page,
  `openWhatsNew` for the in-portal after-update dialog, plus the pure helpers
  (`versionCompare`, `releasesAfter`, `summaryFor`, `inlineMarkdown`) the tests
  cover.
- `src/release-notes.html` / `release-notes.js` / `release-notes.css` — the
  standalone release-notes page, opened in a tab from the popup, the One Job
  menu and the quick-open picker. It is in `web_accessible_resources` because
  the portal links to it with `window.open`.
- `src/content.js` — isolated world: initial list→calendar rewrite, nav menu,
  group/resource fetching and caching, pins (the strip and the menu's pin
  buttons), the pins strip, the day grid under it, settings, the shared overlay
  shell and its overlays (pinned overview, resource statistics, the radar
  Easter egg), and the after-update "what's new" dialog.
- `src/page.js` — page world: `history.pushState`/`replaceState` patch, the
  explicit-list detection, the single-resource calendar (XHR payload filter
  + group-filter bypass), and the `navigator.geolocation` block.
- `src/background.js` — service worker that proxies Luma's public API (CORS and
  caching); the only place that talks to `api.luma.com`. Also records the
  update marker (`onejob:notes-request` / `onejob:notes-from`) on
  `chrome.runtime.onInstalled` that the after-update dialog reads.
- `src/overview.html` / `overview.js` — standalone pinned resources page; the
  body is empty and `overview.js` mounts the shared view into it.
- `src/overview.css` — stylesheet for both overview variants (page and overlay).
- `src/stats.css` — the statistics screen's own styles, loaded after
  `overview.css` in the same shadow root so it can reuse the palette, header,
  buttons, notices and footer.
- `src/radar.css` — the radar scope's own styles, also loaded after
  `overview.css`; the scope stays a dark screen in both themes.
- `src/popup.*` — toolbar settings UI (ten toggles, the tour replay row, the
  release-notes row and version, group cache status, link to the pinned
  overview).
- `tests/` — `node --test` suites plus browser harnesses: `fixture.html`
  (debugging the content script), `screenshots.html` (README and store images
  with invented members, machines and bookings), and `popup-screenshot.html`
  (the toolbar popup with mocked Chrome storage). Run them from
  `python3 -m http.server 8765`; portal screenshots are 1280×800 and live in
  `docs/screenshots/`.

## One portal per build

- Nexudus gives every space its own domain, so the manifest can only name one:
  `config.portal.origin` in `content_scripts.matches`, and
  `https://<config.portal.webAddress>.spaces.nexudus.com/*` in `host_permissions`
  for that space's API. `tests/manifest.test.mjs` asserts both, so a retarget
  that misses one fails the tests.
- There is deliberately no runtime portal switching. Doing it needed `scripting`,
  an optional `https://*/*` host permission and a wildcard
  `https://*.spaces.nexudus.com/*`; the Web Store flags exactly that as overly
  broad, and a niche extension asking for every site is a review liability. The
  implementation is preserved on the `runtime-portals` branch — if a second space
  wants the same build, fork that branch rather than re-deriving it.
- `web_accessible_resources.matches` is the same portal origin: `page.js` and
  `overview.html` only have to be loadable from the portal they run in.
- The mirrored session carries `origin` (`onejob:session`), and
  `overview-view.js::portalOrigin()` uses it for every absolute link. The
  in-portal overlay reads its own `location.origin` instead, which is always the
  portal it is mounted in.
- Luma is gated to `config.portal.origin`: `config.luma.source` is one space's
  calendar, so `lumaAvailable()` disables the overview's event fetching on any
  other origin. `.button[hidden]` in `overview.css` stays because `.button`'s
  `display: inline-flex` outranks the UA `[hidden]` rule.

## Portal facts this relies on

- The portal is Bootstrap 5.3 with `data-bs-theme` switching (dark `--bs-body-bg`
  is `#212529`) and overrides the palette to the brand orange: `--bs-primary`
  is `#ff5b13` in both themes, with matching `--bs-primary-bg-subtle`
  (`#ffdecf` light, `#331207` dark) and `--bs-primary-border-subtle`
  (`#ffbd9f` / `#993608`). Injected CSS therefore takes every colour from
  `--bs-*` (with a fallback) and never hardcodes `#0d6efd`: Bootstrap's stock
  blue is not in the portal's palette, and a solid fill with white text is the
  one treatment nothing else on the page uses. `tests/screenshots.html` loads
  the stock Bootstrap theme, so it shows blue — to judge colours against the
  real portal, set those variables on `<html>` (and `data-bs-theme="dark"` for
  dark mode) before looking.
- Routes: `/<webAddress>/bookings/<type>/<view>`, views
  `list|calendar|floorplan|map`, type slugs like `machines`, `labs`.
- The bookings calendar is FullCalendar, and the portal fixes the view durations
  in `BookingCalendar-*.js`: `day: resourceTimeGrid/1`, `week:
  resourceTimeGrid/7`, `month: dayGridMonth`, `list: listDay/1`, with
  `dayMinWidth: 150` for the week. The URL's `start`/`end` only decide which
  bookings are fetched, so **the number of day columns cannot be changed from
  the URL** — widening the range gives one week of columns and no second week.
  Two weeks would need the live instance (reachable from the `.fc` element's
  React fiber), a mutation of the cached view spec's `duration` plus a
  `changeView` round-trip — verified working on 6.1.15, but unsupported, and the
  header is printed from `start + 6 days`, so it would still name one week. Not
  done: the week stays 7 days and the ◀ ▶ buttons jump a week instead.
- Filters are query params: `group=<exact GroupName>`, `type=<id>`,
  `Allocation`, `customFields`. Both the list and the calendar filter by them.
  There is no per-resource query param; the extension adds
  `onejob-resource=<Resource.Id>` and handles it in `page.js`.
- `GroupName` values frequently end with a space (`"Machines: CNC Machining "`).
  The portal compares the query value with `!==`, so keep the raw string for
  links and only trim it for display — trimming the URL value silently returns
  no resources.
- The portal wraps the whole app in a geolocation provider that calls
  `navigator.geolocation.getCurrentPosition()` on mount (location context for
  the AI assistant, not the map/filters). Safari only keeps a denial for a day,
  so it prompts on every visit. `page.js` replaces
  `Navigator.prototype.geolocation` with an `undefined` getter before the app
  boots, which sends the provider down its "not supported" branch; the portal
  has no CSP header, and nothing else in its bundle touches the API. Controlled
  by the popup's *Block location prompt* toggle (`settings.geoBlockPrompt`,
  default `config.geo.blockPrompt`); `page.js` keeps the original
  `Navigator.prototype` descriptor so turning it off restores the real API.
- Resource groups come from `GET https://<webAddress>.spaces.nexudus.com/api/public/resources/published/details`
  (`{ Resources: [{ SystemResourceType, GroupName, HasImage, GalleryImageIds,
  UpdatedOn, ... }] }`), authorised with the `AUTH_TOKEN` cookie the portal
  itself sets (readable JS cookie). The portal's image endpoints are
  `/en/publicresources/getimage/<id>` and, when `HasImage` is false but
  `GalleryImageIds` is not empty, `/en/publicresources/getgalleryimage/<galleryId>`;
  both take `w`, `h`, `mode`, `anchor=middlecenter` and a `cache` timestamp.
- `SystemResourceType` → slug mapping mirrors the portal's own table (10 =
  machines, 5 = labs, 1 = meeting-rooms, 4 = event-spaces, …); keep
  `config.resourceTypeSlugs` in sync.
- The portal's *View* dropdown toggle has `id="resourceViewDropdown"`; its menu
  links end in `/list` or `/calendar`.
- Below 1200 px the portal hides the navbar and shows a bottom dock
  (`nav[aria-label="Main navigation"]`, CSS-module classes like `_dockBtn_…`).
  The dock button copies the class names of an existing dock button at runtime,
  so hashed class renames do not break it; its sheet is our own markup
  (`.onejob-sheet-*`) appended to `<body>`.

## Pinned resources

- Pins live in `chrome.storage.local` (`onejob:pins`) as
  `[{ id, name, group, type }]`; the menu mirrors the raw `group` string so a
  pinned link still works if the cache is stale.
- The per-tab marker `onejob:pinned-resource` is in `sessionStorage` and holds
  `{ id, name, group, type }`. The content script writes it on click; `page.js`
  also writes it from a shared `?onejob-resource=<id>` URL. The portal strips
  unknown query params while normalising the bookings URL, so the marker is what
  keeps the view alive after boot.
- `page.js` filters the `/api/public/resources/published/details` XHR response
  down to the pinned `Id`. The portal fetches that endpoint with axios (XHR),
  not `fetch`. The override defines `responseText` (and `response` when
  `responseType === "json"`) on the XHR instance; the `load` listener runs
  before axios's `loadend`.
- While pinned, `page.js` overrides `URLSearchParams.prototype.get` to return
  `null` for every key except `start`, `end` and `view`: a leftover portal
  category/capacity/amenity filter would hide the pinned resource. It calls the
  saved original `get` internally to avoid recursion.
- Leaving the pinned view (different type, non-calendar view, non-bookings page)
  clears the marker and forces `location.assign(...)` from the history patch:
  the portal caches the filtered resources in React Query, so an SPA-only
  navigation would keep the one-resource payload.
- The portal's own *Bookings* menu and *View* dropdown links carry no
  `onejob-resource` (the View links can even copy the current parameter), and
  React Router ignores a navigation to the URL already in the address bar. A
  capture-phase click handler therefore clears the marker for any normal
  calendar/list link of the pinned type and navigates in full. The View
  dropdown handler strips the parameter before navigating. Without this, the
  single-resource view stuck around and hid every other booking.
- `pinnedActive` (in-memory) says whether the pinned view is live for this
  document. The marker alone is not enough: the portal normalises the URL to
  drop `onejob-resource`. On boot the marker is only kept for a `reload`
  (`performance.getEntriesByType("navigation")`); a fresh navigation to a plain
  calendar URL clears it. SPA date changes keep it. The Previous/Next handler
  re-adds `onejob-resource` to its `pushState` URL for the same reason.
- The strip's *Show all* link keeps the resource's group (`pinnedGroup()` in
  `content.js`), so the calendar returns to the same category instead of the
  first resource of the whole type. The group comes from the session pin, then
  the cached resource list, then the URL.
- Pins are shown in a strip at the top of `<main>`, not in the menu:
  `ensurePinsBar()` builds `onejob-pins-bar` inside a `.container` wrapper
  (`onejob-pins-bar-wrap`) on every portal page. Each chip links to the
  single-resource calendar and carries its own unpin button. While a pin is the
  only resource on screen the strip also ends with the *Show all …* link, which
  replaced the separate banner that used to sit above the calendar — one row of
  pin state instead of two saying the same thing. The strip is rebuilt only when
  `pinsBarKey()` changes: the `MutationObserver` schedules an ensure pass for
  every DOM mutation, so rebuilding unconditionally would loop.
- On a single-resource calendar, `k` toggles that resource's pin. Keyboard help
  always lists it and labels that scope; the key is ignored in editable fields
  and dialogs like the other character shortcuts. Unpinning with `k`, from the
  One Job menu's Resources section, or from the pins strip keeps the
  single-resource calendar open.
- The resource heading also carries a `.onejob-scope-pin` toggle
  (`syncScopePinButton()` in `content.js`), shown only when the scope has a
  `resourceId`; it pins/unpins that resource in place and is kept in sync by
  `ensurePinsBar()` on every pass.
- On a type/category or pinned single-resource calendar, the wrapper shows a
  `.onejob-calendar-scope-heading` above the pins strip with the category or
  resource name. A single resource with `allocation > 1` appends
  `N bookable units` to its detail line, and a resource with image metadata
  shows its picture at the right (`OneJobUrl.resourceImageUrl`; hidden again
  if the image request fails). `config.usefulLinks` adds scoped external
  tools under the detail line (`G.usefulLinksForScope`; filters are `type`,
  prefix/trailing-space-insensitive `group` and optional `resourceIds`), such
  as the CNC feeds-and-speeds calculator. It is omitted on `/all`.
- Where the strip is mounted depends on `<main>`'s own display
  (`mountPinsBar()`): booking pages have a plain block `<main>` and the strip is
  its first child, but the personal pages (`/user/dashboard/*`) render
  `<main class="d-lg-flex gap-4 mobile-padding">` — a 200px left menu next to the
  content — so a child of it becomes a column of its own and reflows the page.
  For a flex/grid `<main>` the strip is inserted immediately before `<main>`
  instead. The check runs on every ensure pass, and `resize` schedules one,
  because the portal only adds `d-lg-flex` from 992px up.
- The group row is the toggle: clicking the group name opens its resources. It
  used to navigate to the group's calendar, which is what testers clicked
  instead of the chevron. The group's own calendar is the *Show all* row at the
  end of the expanded list (a group with no resources keeps the plain link). The pin button is always visible (dimmed at `opacity: 0.55`,
  full on hover/focus and when pinned) because hover-only hid the one
  affordance people needed to find.
- The calendar's Previous/Next buttons are horizontal scrollers for
  `.fc-scroller`, not week navigation. A single pinned resource fits, so the
  clicks are no-ops; `page.js` intercepts them in the capture phase and shifts
  the URL's `start`/`end` by the visible day count (7 for week, 1 for day),
  then dispatches `popstate` because React Router ignores raw `pushState`.
- `cache.groupsVersion` is 5 (v2/v3/v4 caches are still used as a fallback while
  the resource list is fetched). v4 added each resource's `Allocation` to the
  cached list so the availability grid can tell partial use of a multi-unit
  resource from a fully booked one; v5 added `HasImage`, `GalleryImageIds` and
  the update timestamp for the calendar header image.

## Pinned resources overview

- `overview.html` is a standalone extension page (opened from the popup's
  **Overview →** link). In the portal, **Booking Overview** is the first row of
  the **One Job** menu (`overviewLabel` in `config.nav`) and opens the same view
  as an overlay. The row is not shown when that menu is switched off. It has no
  pins requirement either, since the overview still lists the member's own
  bookings. Both render one card per pin, mirroring the Django web app's
  dashboard widgets: icon, name, group, day-grouped bookings and resource
  events. The card title links to the single-resource calendar; the × button
  unpins it.
- The overview markup, fetching and styles live in `src/lib/overview-view.js` and
  `src/overview.css`, which are shared by the standalone page and the in-portal
  overlay. The overlay mounts the same module into a shadow root, so its generic
  class names (`.card`, `.notice`, `.button`) cannot collide with the portal's
  Bootstrap styles in either direction.
- The overlay injects `overview.css` as a `<style>` (fetched once per page via
  `chrome.runtime.getURL`) rather than a `<link>`: a link inside a shadow root
  loads after first paint, which showed the panel unstyled for a frame.
- `.onejob-overview-panel` fills the available viewport with a small outer
  inset instead of sizing to its content, so the panel never grows as bookings
  arrive — a content-sized panel visibly jumps on open. On phones it is a
  nearly full-height bottom sheet, leaving only a small top gap.
- The card grid uses `auto-fit`, not `auto-fill`: with auto-fill a short pin
  list leaves a blank track (and a big gap) to the right of the last card.
  `minmax(300px, 1fr)` in the panel (340px on the page) lets the column count
  follow the expanded viewport. Do not raise that minimum back to 320px — a
  1440px window leaves 1316px of content and four
  320px cards need 1328px, so it silently fell back to three columns.
- `.my-bookings` holds a single card, so it is a fixed `minmax(0, 420px)` track;
  auto-fit would stretch it across the whole row.
- **O** opens the overlay from anywhere on the portal while single-key shortcuts
  are on; **Alt+O** (`config.overview.shortcut`) also works either way.
  `matchesShortcut` compares `event.code`, because Option+O reports
  `key: "ø"` on macOS; the handler ignores keystrokes in inputs, textareas,
  selects and contenteditable elements.
- Extension pages cannot read the portal's `AUTH_TOKEN` cookie. `content.js`
  therefore mirrors a live session into `chrome.storage.local`
  (`onejob:session`, `{ accessToken, webAddress, expiresAt, savedAt }`) on every
  portal load. If the page says "Connect to the members portal", the portal has
  not been opened since install; if it says the session expired, open the
  portal to renew it.
- Bookings come from `GET https://<webAddress>.spaces.nexudus.com/en/bookings/fullCalendarBookings?showAll=&includeEventBlocks=true&start=…&end=…`
  (without `includeEventBlocks` the feed carries no `event: true` records, so a
  workshop the events endpoint does not echo never reaches the overview)
  and resource events from `/en/bookings/fullCalendarEvents?start=…&end=…`, both
  with the bearer token, `x-nx-app-name: portal` and `X-Use-Timezone: true`.
  The endpoints return every record in the range; the page filters by pinned
  `resourceId`. Do not add `resourceType` unless you also handle pins whose
  type is missing. `buildModel` adds the events feed first because an
  `event: true` copy shares its id with the events-feed entry and the first
  item wins; a copy whose title repeats the machine's name reads "Event".
- Events include space-wide happenings with `resourceId: 0`; only events whose
  `resourceId` matches a pin are merged. Their `shortDescription` and
  portal-relative `url` feed the expandable *Reserved* row.
- Both `/en/...` feeds return UTC instants: `lib/overview.js::parseTimestamp`
  converts them to the browser timezone. An `08:00Z` booking shows at 09:00 and
  a `10:00Z` workshop at 11:00 in Berlin, matching the portal calendar and the
  web app. Do not trust the `ignoreTimezone: true` flag on these payloads.
- The REST `/api/bookings/fullCalendarEvents` endpoint used by the web app/CLI
  returns a different wall-clock value (`11:00Z` for that workshop). The CLI's
  `calendar_event_time` converts it again and prints 10:00, an hour early. This
  page uses the portal's `/en/...` endpoint instead.
- The **My bookings** card fetches `/api/public/bookings/my` with the same
  session and window (`from_Booking_FromTime`/`to_Booking_FromTime` in
  `YYYY-MM-DDTHH:MM` local, `orderBy=FromTime`, `dir=0`, `size=100`), following
  `HasNextPage`. It skips `Cancelled` bookings. Rows show `ResourceName`. It
  never merges Nexudus resource events (they are not the member's bookings) but
  does merge Luma events when the Luma toggle is on.
- `FromTime`/`ToTime` from `/api/public/bookings/my` are naive local wall-clock
  strings (no `Z`), unlike the `/en/...` feeds. `parseTimestamp` parses them as
  local, so no conversion is needed.
- The widget loads independently of pins, so the page still shows personal
  bookings when there are no pinned resources.
- `markOwnedBookings` marks pinned rows that also appear in
  `/api/public/bookings/my` (`mine: true`). Only those titles link to
  `/<webAddress>/public/bookings/edit?id=<bookingId>&resource_id=<resourceId>`;
  the portal fills in `booking`, `start` and `end` from the id. Do not link
  other members' bookings: the edit page cannot fetch them and falls back to a
  new-booking form (`Id: 0`), which is misleading.
- The **My bookings** card title links to
  `/<webAddress>/user/activity/bookings` (the portal's My Bookings page).
- Extension pages bypass CORS through the manifest host permission. The space
  host only allows `https://members.motionlab.berlin` as a CORS origin, so a
  plain web page could not call these endpoints.
- The lookahead is 14 days, like the web app. Day labels mirror
  `short_day_label`: `Today`, then a short weekday for 1–6 days ahead, then
  `2 Nov`. Auto-refresh is 60 s while the page is visible.
- `overview.html` and `overview.css` are listed in `web_accessible_resources`
  so the portal's content script can load them from the page's origin. The
  overlay only needs `overview.css` there (it injects the text as a `<style>`);
  `overview.html` stays listed for the popup's standalone tab and future use.
  Its scripts do not need to be listed (they load from the extension origin).
- Unpinning from the page writes the same `onejob:pins` array, so the portal
  menu and the popup update through their `chrome.storage.onChanged` listeners.

## Booking from the overview

- Hovering a row in the overview reveals a **+** on each side of its title
  (`titleWithGaps` / `gapButton` in `overview-view.js`). Left books a slot
  **ending** at that row's start, right one **starting** at its end. They appear
  on real bookings, workshop reservations and the **My bookings** rows, but not
  on Luma events (space-wide, so "before" and "after" would not mean the
  resource).
- **A `+` is only rendered where the resource is free.** `lib/overview.js::rowGap`
  returns the free time to that edge (Infinity when nothing is in the way) and
  the view drops the button at `<= 0`. The frontier is taken over every row that
  starts earlier (before) or ends later (after), not the neighbouring row in the
  list: a longer booking that overlaps this one and runs past it removes the
  button too. Rows of another resource and Luma events are ignored, and a
  started booking never gets the left button, since the portal refuses bookings
  that end in the past. The dialog's preview is still the authority — the model
  only covers the lookahead window and the card's own resource.
- The buttons keep their 1.15rem slots at all times and only animate
  `opacity`, so a row does not jump under the pointer. They are `0` until
  `.booking:hover`/`:focus-within`, `0.45` under `@media (hover: none)`. The
  size lives in `--gap-button`, because the slot has to be reproduced: a row
  with no before-button (a Luma event, no gap, or already started) gets
  `booking-main no-before`, whose left padding reserves it — otherwise its title
  starts ~22px left of every other row's. The trailing slot is not reserved,
  because a badge follows the title rather than a column.
  `.booking-event`'s negative margin carries an extra `-2px` for its left
  border, or the border shifts the time and title 2px right.
- `lib/overview.js` owns the pure parts: `bookingWindow(booking, side, minutes)`
  (epoch stamps, crosses midnight), `rowGap`, `basketBody`, `defaultProfile`,
  `resourceInterval`, `durationLabel`, `bookingError`. The view owns the HTTP.
- The shared dialog shows start, end and duration. The start or end touching
  the selected slot/adjacent booking stays fixed; editing the other endpoint or
  duration updates the remaining value, while the existing gap and resource
  interval checks still apply.
- **There is no plain create-booking endpoint.** The portal's own booking form
  posts a basket item, so this is the write path (all on the space host, which
  the existing host permission covers — no manifest change):
  - `GET /api/public/coworkers/profiles?f=1` → `{ Profiles: [{ Id,
    IsDefaultProfile, FullName }] }`; the default (else first) profile's `Id` is
    the `CoworkerId`. The portal's auth context resolves the same way. Fallback:
    the first `CoworkerId` in `/api/public/bookings/my`, which
    `normalizeMyBooking` now keeps.
  - `GET /api/public/resources/published/<id>` → `IntervalLimit`, the duration
    increment when present; without it, the dialog allows whole minutes.
    `/published/details` is a
    different URL — match the numeric id, or the groups payload is returned.
  - `POST /api/public/checkout/basket/preview`, then
    `POST /api/public/checkout/basket/invoice`, both with
    `{ Basket: [{ Type: "booking", Booking: { ResourceId, FromTime, ToTime,
    FloorPlanDeskId: null, CoworkerId, CoworkerFullName, ChargeNow: false,
    BookingVisitors: [], BookingProducts: [], CustomFields: { Data: [] }, Id: 0
    } }], agreedTermsAndConditions: true, createZeroValueInvoice: true }`.
    `FromTime`/`ToTime` are `Date#toISOString()` instants, exactly what the
    portal's axios sends. Both need `Content-Type: application/json` and the
    `X-Nexudus-Client-Session` header (8–64 chars; the portal keeps one per tab
    in `sessionStorage`, we keep `onejob:checkout-session`).
  - `/api/spaces/bookings` (what `nexuml-py create` uses) is **not** the path:
    it needs a REST token and the `Booking-Create` role, not the portal session.
- The preview answers `{ checkout: { Errors, TransactionTotalAmount }, preview:
  { TotalAmount, Currency: { Code }, Errors, Message } }`. Refusals are
  **200s with `Errors[0].PropertyName`**, not HTTP failures, so `fetchJson`
  takes `allowErrorBody` (it returns `{ status, data }` and tolerates an empty
  or non-JSON body); the codes (`BOOKING_CONFLICT`, `EVENT_CONFLICT`,
  `INVALID_INTERVAL` with the block size in `AttemptedValue`,
  `NO_PAST_BOOKINGS`, `TOO_SHORT`, `TOO_LONG`, `INVALID_TARIFF`, `NO_CREDIT`,
  `CHECKOUT TC MISSING`, …) are translated by `bookingError`, mirroring the
  portal's own table in `PublicResources-*.js`. Unknown codes show the server's
  message or the code itself.
- **The invoice's success body is not a fixed envelope.** The portal only reads
  `WasSuccessful === false`, `TransactionTotalAmount` and `Id` from it, and the
  live endpoint answered with something else entirely (the created record),
  which an earlier `isBasketResponse` check reported as "unexpected response"
  *after* the booking had been created. Treat any 2xx that does not say
  `WasSuccessful: false` as created; `basketTotal`/`invoiceId` read the fields
  tolerantly and default to 0/no payment. Keep the shape guard on the preview
  only, where a bogus body would otherwise enable Confirm with a fake "Free".
- A positive `TransactionTotalAmount` is the portal's "Proceed to Payment"
  case: the dialog closes, the panel closes and the tab goes to
  `/<webAddress>/checkout/payment?invoice_id=<Id>` (the standalone page opens
  that in a new tab). That is what the portal does; do not invent a different
  flow. The dialog shows the price from the preview either way.
- The dialog is a native `<dialog>` appended to the view root (the standalone
  page's body or the overlay's shadow root). The top layer beats
  `.onejob-overview-overlay`'s `z-index: 2000` and `::backdrop` covers the whole
  window, so do not build a div modal. `mount()` returns `hasOpenModal()`, and
  `content.js::onOverlayKeydown` returns early while it is true — the document
  capture handler runs before the shadow root, so this is the only way to let
  Escape close the dialog first.
- The dialog opens on `lib/overview.js::gapDuration`: the configured
  `config.overview.booking.defaultMinutes` (60), capped by the clicked side's
  free minutes and snapped **down** to the platform interval when present. A
  30-minute gap opens on 30 min, not an hour the checkout would refuse.
  `gapButton` passes the
  `rowGap` value through; `dialogState.gapMinutes` (null when unbounded) caps
  the hours field, hides presets longer than the gap and rejects a longer
  combined duration instead of sending it. Do not re-derive
  the gap in the dialog: the model may have moved on.
- Durations are entered as separate whole-hour and 0–59 minute fields, then
  validated locally before any request: a positive multiple of the platform
  interval when reported (otherwise any positive whole-minute duration), at
  most the gap (or `config.overview.booking.maxDurationMinutes` when unbounded).
  Presets come from `config.overview.booking.presets`; a preset that is not a
  multiple of a reported platform interval, or longer than the gap, is hidden.
  Previews are debounced
  350 ms and aborted on every change, so typing a duration does not queue
  requests.
- After a successful create the dialog closes, `load()` refetches and
  `showSuccess` renders a **fixed** `.notice.success` toast at the bottom of the
  window (`SUCCESS_MS`, 8 s). It floats on purpose: the confirmation arrives
  after a refresh that can leave the member scrolled past the top of the list,
  where an in-flow notice was invisible. `load()` clears it and its timer, so a
  refresh removes it early; do not render it in `renderNotice` (that one is for
  failures).
- **Cancelling is a DELETE with a reason body.** A row that is `mine` also gets
  a `×` (`gap-cancel`, red hover) that opens the cancel dialog. It posts
  `DELETE /api/public/bookings/<id>` with
  `{ id, cancellationReason, cancellationReasonDetails }` — the same body the
  portal's edit page sends — after `GET /api/public/bookings/<id>/cancellationFee`
  (`{ hasCancellationFee, cancellationFee }`, only used for the warning; a failed
  lookup must not block cancelling). The reasons are
  `config`-free in `lib/overview.js::CANCEL_REASONS`: `NoLongerNeeded`,
  `TooExpensive`, `BadPreviousExperience`, `RebookedForADifferentTime` and
  `Other` (which needs the ≤1024-char detail, sent only for *Other*; every other
  reason sends an empty string). The API rejects a cancellation without a
  reason, so Confirm stays disabled until one is picked.
- Cancellation refusals come back as `Message` (or `Errors[0].PropertyName`) and
  are mapped by `cancelError`: `ALREADY_INVOICED`, `NO_ACCESS`,
  `CHANGE_NOT_ALLOWED`, `CANNOT_CANCEL_IF_STARTED` and
  `BREAKS_CANCELLATION_POLICY|<minutes>`. The dialog stays open on a refusal so
  the reason can be changed; the row is only removed by the `load()` that follows
  a success. A row that already started gets a disabled `×` — the API refuses
  those anyway.
- Both dialogs share `dialogShell` and one `closeDialog()`, which tears down
  whichever is open (and bumps both tokens); `hasOpenModal()` checks both, so
  Escape ordering keeps working for either. Do not add a third dialog without
  going through the shell.
- `tests/fixture.html` mocks the four endpoints and appends created bookings to
  `window.__fixtureBookings`; its invoice answer is the bare `{ Id }` the live
  endpoint actually returns, not the preview's envelope. `window.__fixtureBasket`
  holds the last body, and `window.__fixtureCancelled`/`__fixtureCancelBody` the
  last cancellation. The preview there refuses overlaps with
  `BOOKING_CONFLICT` and slots that start in the past, which is how the error
  path is exercised without the real portal; the `cancellationFee` mock answers
  "no fee" and the `DELETE` removes the booking from both fixture feeds.

## Resource statistics

- **Entry point:** the **Resource statistics** row of the One Job menu
  (`renderMenuContent`), below the nested Resources browser and above keyboard
  help, so it is mirrored in the mobile sheet. `openStatsOverlay()` in
  `content.js` closes the menu and mounts `OneJobStatsView` into the shared
  overlay shell. **S** opens it while single-key shortcuts are on, and **Alt+S**
  (`config.stats.shortcut`) works even when the menu is switched off. There is
  deliberately no separate nav item or popup link.
- **Group scope:** each expanded group's resource list ends with a `Statistics`
  row under `Show all`; it calls `openStatsOverlay({ scope: { type, group, label } })`.
  `OneJobStatsView.mount` stores the scope and `lib/stats.js::filterResources`
  narrows the resource list before `aggregate`, so the heatmap, charts, totals
  and tiles only cover that group. The type filter chips are hidden while
  scoped and the type summary drops the "share of booked hours" (it would always
  be 100%).
- **Data:** bookings from
  `GET /en/bookings/fullCalendarBookings?showAll=&start=…&end=…`, one request per
  **whole calendar month** (the current month ends at `now`). Resources come
  from `/api/public/resources/published/details` (fetched by the view itself,
  because `onejob:groups` is only written while the One Job menu is enabled);
  `onejob:groups.resources` is the fallback when that fetch fails. Only bookings
  whose `resourceId` is in the published list are counted; workshop
  reservations (`fullCalendarEvents`) and Luma events are not.
- **Periods:** 4 weeks, 3 months and 12 months, ending today. `lib/stats.js`
  returns the month keys, and `stats-view.js` fetches the missing/stale months
  with `config.stats.concurrency` workers. Records are deduped by `id` because
  the feed returns bookings that overlap the range, so a booking can appear in
  two month chunks.
- **Model:** `lib/stats.js::aggregate` clips each booking to the period, splits
  its hours across local days and hours, and returns totals, day buckets,
  weekday/hour buckets, booking-length buckets, per-resource bookings/hours/
  `rate`/`share`/`activeDays`/`band`, and the busiest day/weekday/hour. A
  booking that spans midnight counts on each day it touches, so the heatmap's
  daily counts can sum to more than the period total. The resource `rate` is
  booked hours per calendar day of the period; the colour bands are `0`,
  `≤0.5`, `≤1.5`, `≤3`, `>3 h/day` (`config.stats.bands`). `heatmap()` aligns
  weeks to Monday and uses the 95th percentile of daily hours as its intensity
  scale.
- **Cache:** `onejob:stats-cache` is
  `{ version, webAddress, months: { "YYYY-MM": { fetchedAt, records: [[id, resourceId, start, end], …] } } }`.
  `config.cache.statsVersion` invalidates the shape; the current month is fresh
  for `config.stats.cacheTtlMs` (15 min), past months for
  `config.stats.pastCacheTtlMs` (24 h). Refresh forces the selected period. The
  cache is pruned to the newest 13 months and capped at
  `config.stats.maxCacheBytes` (~2 MB); it stores no member names.
- **Overlay shell:** `openOverlay()` in `content.js` builds the same
  `.onejob-overview-overlay` shell for both screens, loads the stylesheet text
  once per file (`overview.css`, plus `stats.css` for statistics) and mounts the
  view with `onClose`. `activeOverlay.kind` stops the same screen from opening
  twice; opening the other closes the first. `stats.css` must stay in
  `web_accessible_resources` so the content script can fetch it.
- **Layout:** the stats root also carries `.overview` (palette, header, buttons,
  notices, footer) and `.is-panel`. `stats.css` adds the period pills, summary
  tiles, heatmap, charts, length bars, resource tiles and band colours. The
  heatmap scrolls inside `.stats-heatmap`; `min-width: 0` on `.stats`, the
  overlay panel and the host stops the year grid from widening the whole
  overlay on narrow windows.
- **Tests:** `tests/stats.test.mjs` covers periods (including month-end), month
  keys, normalisation/dedupe, clipping, midnight/day/hour splits, length
  buckets, bands, zero-booking resources, heatmap alignment/levels and empty
  data. `tests/fixture.html` filters the fixture bookings by the requested
  range; `tests/screenshots.html` generates a deterministic year of invented
  bookings when `window.__statsMode` is set by clicking the stats menu row.

## Category week view

- **What it is:** `OneJobWeekGridView` shows every resource of one menu group
  (or of the calendar on screen) in a shared-hour grid. Week mode shows seven
  day groups; day mode shows one selected date, with one narrow column per
  resource and the same hour axis. The
  portal's own week view cannot do this (`resourceTimeGrid/7` nests days inside
  resources), and reaching into FullCalendar was rejected for the same reason as
  the two-week idea above, so this is our own overlay (`kind: "week"`,
  `openWeekOverlay()` in `content.js`, stylesheets `overview.css` +
  `weekgrid.css`).
- The week panel is content-height by default, bounded by the available
  viewport height. `openOverlayNow()` exposes the view kind on the outer
  overlay's `data-kind`, so only the week grid opts out of the full-height
  panel used by the overview and statistics views.
- **Entry points:** `c` opens or selects the vertical Caro layout and `y` the
  horizontal Yannik Kiosk layout on any page (the calendar's scope on a
  bookings calendar; elsewhere the last scope the view showed —
  `onejob:week-scope` in sessionStorage, written by `openWeekOverlay` and by
  the view's `onScopeChange` whenever `setScope` runs — then the first pin,
  then the first menu category; a remembered `resourceId` that the published
  list no longer has degrades to its category). `openWeekOverlay()` passes an
  explicit `layout` mount option when opening and the view applies it after
  the settings read, preserving the rest of `onejob:settings`; when a week
  view is already open the same entry points call its public `setLayoutMode()`
  instead of reopening it. The One Job menu has one row per layout, plus a
  scoped `Week view` row under `Statistics` in each group's list
  (so it is in the mobile sheet too) and `barActions()`, which puts *Week view*
  and *Statistics* (plus *Show all …* while a pin is open) as text links at the
  right end of the pins strip, in the style of the existing *Show all* link
  (`.onejob-pins-actions`, `.onejob-pins-action`). The strip now also exists on a
  bookings *calendar* route with no pins, holding just those links
  (`ensurePinsBar` checks `calendarScope()`); its key includes the scope label and
  `settings.weekGrid`. Statistics opens scoped to the category on screen. **Never
  put these inside the portal's toolbar:** the first version put a button next to
  the View dropdown, and the portal's calendar then re-rendered badly
  (FullCalendar logged `Unknown option 'currentTime'`/`'calendarView'`, and the
  bookings flickered and vanished). Our strips are the only injected content in
  `<main>`. Scope comes from
  the URL (`type` + raw `group` query value, which can end with a space; no
  `group` means the whole type). Not offered on `/all` (`calendarScope()`). On a pinned
  single-resource calendar the scope carries `resourceId` (from `dayGridPin()`),
  the view filters the list to that one resource, hides the rotated names
  (`.is-single`) and each day gets `--wg-day-min` (7rem) instead of 30px.
  A separate Week/Day toggle controls the date layout, not the resource scope.
  Day mode opens today from the current week, or Monday from a browsed week;
  its arrows move by one day and Today returns to the current date. Switching
  back to Week selects the week containing the chosen day. `dayOffset` is
  relative to today; cached booking data remains keyed by week start.
  The header's layout toggle controls the time-axis orientation.
  `settings.weekGridLayout` (default `config.weekGrid.layout`, `vertical`) lives inside
  `onejob:settings` and is deliberately not a popup row: the toggle in the view
  is the control; direct `c`/`y` entry points write the same preference.
  Yannik Kiosk (`horizontal`) is the same week grid transposed —
  day sections run down the page, each resource is a row and time runs left to
  right. It is not a second model or data path: `horizontalGrid()` and
  `verticalGrid()` share `weekGrid`, `resourceCell()`, `capacityInfo()`,
  `blockNode()`, `eventBand()`, `nowMarker()` and the dialogs, while
  `stampAt()`/`slotFor()` and the ghost/cursor positioning branch on
  `isHorizontal()`. Keep it that way when changing booking or capacity logic.
  The header's `.wg-modes` switch picks what the grid shows
  (`state.mode`, `resourcesFor()`): `single` (only with `resourceId`), `pinned`
  (the pins of the scope's type, offered when there is more than the one machine),
  `category` (type + group), one `cat:<n>` per *other* category the member has
  pins in (`otherCategories()`, derived from the pinned resource's live group in
  the published list because a pin's stored group can be stale; skipped when the
  scope is a whole type that already contains it) and `mine` (machines `W.ownedResourceIds` finds in the
  visible week, in any category). The first three come from the published list;
  `mine` depends on the week, so `buildModel()` recomputes `state.resources` on
  every week change. Category labels come from `scope.categoryLabel`. Own
  bookings are matched by id, then by the member the record names, and only a
  record that names nobody falls back to overlapping an own booking in time
  (otherwise a tentative booking next to yours turned green).
  A block's tooltip names the member (`coworkerName` from the feed, or the
  reservation's title) and is printed inside the block after the booking's start time (`10:00 Alex Kim`): vertically from the top, like the
  machine names, in narrow columns, and horizontally with one or two columns per
  day (`.is-wide`). Names are only displayed, never stored.
  Colours stay inside the overlay palette: other members' bookings are a
  neutral grey (`--fg` mixed into `--surface`), the member's own use `--accent`;
  no green. Records of the same member on the same resource with the same start
  and end (different ids; the resource has `AllowMultipleBookings`) become one
  visual block with `count` ("×2"), because the portal's calendar draws them
  once; the count still consumes that many units of the resource's `Allocation`.
  Multi-unit resources show each day's peak concurrent usage plus one spare
  visual lane, up to `Allocation`; when the day is empty, one lane remains.
  If the feed exceeds `Allocation`, all used lanes stay visible. Bookings after
  a successful create are refetched so another spare appears when capacity
  remains. The full `Allocation` still controls availability, and the feed does
  not map a booking to a particular physical unit. A workshop/resource event is
  different: Nexudus holds the resource itself for the event, so the reserved
  block gets `unitCount = Allocation` and fills every lane rather than looking
  like one concurrent booking. A record that names nobody
  is never merged. Checked against the live feed: one
  member's 13:00–23:45 booking arrived as two records on the Enclosure 0,4mm, two
  on the MK4S and four linked copies on the "3D Printing Lab", which is not in the
  machines category. Overlapping blocks in a column get `lane`/`lanes` from `assignLanes` and sit
  side by side. The strip is rebuilt only when its scope changes (`ensureNav` runs
  on every mutation). The popup's `settings.weekGrid` (default
  `config.weekGrid.enabled`) removes both.
- **Data:** per visible week, `fullCalendarBookings` (`showAll` **and
  `includeEventBlocks=true`** — without the latter the feed carries no
  `event: true` records at all, so every merge below silently saw nothing;
  normalised with `perResource: true` so a linked booking shows on every
  machine it blocks),
  `fullCalendarEvents` (workshop reservations with a `resourceId`, drawn hatched
  and counted as occupied) merged in `mergedReserved` with the `event: true`
  copies inside the bookings feed — the record normaliser drops those and the
  events endpoint does not always echo them, so both sources are deduped by
  resource and span — and `/api/public/bookings/my` (own bookings; the first
  record naming its coworker identifies the member so finished bookings stay
  highlighted). A bookings-feed copy repeats the machine's name as its title,
  so it is labelled "Event" (the portal's own label) and flagged `genericName`;
  `mergedReserved` and the grid's per-span dedupe prefer the events feed's
  workshop name for the same span, so a linked expansion and the direct copy
  do not draw twice. `weekGrid` also expands each reserved event onto every column
  linked to its resource: Nexudus blocks a machine when a linked resource (say
  its lab) is busy, but the events feed names only the linked resource's id,
  so a generic "Event" on a lab would be dropped even though the portal draws
  it on the machine. `LinkedResourceIds` lives on `/api/spaces/resources`
  (paginated `Records`; the published details payload does not carry it —
  checked live) and `G.linkedResourceIds` parses it in both directions; the
  copies carry the `linked` flag. A failed links fetch just leaves the map
  empty. The week view also reads the published resource's `Allocation`
  for concurrent-unit capacity; cache format v4 keeps the same public value in
  the cached resource list for the availability grid. Luma comes through the
  background worker and follows the overview's `settings.lumaEvents`. Weeks are cached in memory for `config.weekGrid.cacheTtlMs`;
  the open view refreshes every minute unless a dialog is open. Resources come
  from the published list, narrowed by `S.filterResources` and sorted by name.
- **Model:** `lib/weekgrid.js::weekGrid` clips each booking to every day it
  touches and positions blocks in percent of the hour window. The window
  (`config.weekGrid.hourFrom`/`hourTo`, 06–22) grows to include any booking
  outside it, so nothing is hidden. Blocks keep `rawStart`/`rawEnd` for the real
  times of a booking that crosses midnight.
- **Day visibility and colours:** `W.visibleDays()` omits elapsed days only
  when the selected week contains today; navigating to a historical week keeps
  all seven days. Weekends have a subtle surface tint; each day header has a
  distinct tint and divider. The popup's `settings.machineColors` preference
  (default true) controls related-machine colours; `W.machineColorMap()` groups
  related names (for example WASP, Prusa, Formlabs, GS, OLSK, ewm and Hammer)
  by hue and gives each resource a stable shade.
- **Booking:** a pointer position becomes a time via the cell's bounding box
  (vertical: y is time and x selects the visible capacity lane; horizontal:
  x is time and y selects the lane) for the dashed booking preview, while
  the create request still targets the resource/time (not a physical unit);
  `slotAt` snaps it down to `config.overview.booking.slotSnapMinutes`, says
  whether the resource has capacity for the snapped interval and how long it
  stays available before reaching full capacity (capped at midnight). Clicking
  an own booking opens the cancel dialog; clicking a free capacity lane opens
  `dialogs.openBooking({
  resourceId, resourceName, startStamp, gapMs })`.
- **Keyboard booking:** `b` (or mounting with `bookingCursor`) arms a slot
  cursor (`state.cursor` = { dayIndex, columnIndex, minutes, span } into
  `visibleDayObjects`, the same filtered day list the grid renders — day view
  shows one). In the vertical Caro layout arrows move it up/down by the snap
  step and left/right between machines wrapping across days at each day's ends;
  the horizontal Yannik Kiosk layout transposes those directions. `+`/`-` grow and shrink
  `span` (initialised to `config.overview.booking.defaultMinutes`, the same
  default the click path gets) by a snap step — an hour with Shift — capped at
  the free gap and the window end (`navigator.keyboard.getLayoutMap`, when the
  engine has it, finds the physical `+`/`-` keys so a Shift variant that types
  `*`/`±`/`?` on ISO layouts still registers), Enter runs
  the same occupied/past logic as `onCellClick` and passes `span` to
  `openBooking` as `durationMinutes` (the dialog's `gapDuration` still caps
  it), and a pointer move disarms it — the last input method wins. The cursor
  never sits in the past: `dayFloorMinutes` is `hourFrom` or, once a day is
  under way, the next snap boundary after now; moves clamp to it, a wholly
  past day cannot be landed on, `armBookingCursor` skips spent days and
  refuses on a wholly past view, and `clampCursorToValid` drops the cursor on
  re-render if its day has become unbookable. The aimed cell and that day's
  `.wg-name` (or the row's `.wg-hname` in Yannik Kiosk) carry `.is-aimed`; the live `Aiming <machine> · <start>–<end>`
  readout is the `.wg-aim` bar above the grid — do not put a label back on the
  box itself, because `.wg-col`'s `z-index` makes each column its own stacking
  context and an overflowing chip paints under the next column's blocks.
  `t` needs no cursor branch of its own: the header's Today button carries
  `K.setHint`, and `handleShortcut`'s `[data-onejob-shortcut]` fallback clicks
  it — the same mechanism the W/D buttons and pills use. Escape reaches the
  view through the overlay's
  `dismiss` hook, which `content.js::onOverlayKeydown` calls after
  `hasOpenModal` and before closing the overlay. Off a calendar page `b` has no
  scope, so it opens the resource picker with `pickerIntent = "book"`: a pick
  opens the week view scoped to it and armed.
- The `p` picker keeps each result as a listbox option; its footer Pin/Unpin
  button acts on the active resource without dismissing the dialog, then
  refreshes results while preserving that resource's active selection. Keep the
  button outside the option rows so they do not contain nested interactive
  controls. Keyboard: Tab/Shift+Tab cycle between the search field and the
  footer button (preventDefault — otherwise the browser focuses the `<dialog>`
  itself, where Enter does nothing); Enter on the button toggles; Ctrl+Enter
  (⌘+Enter on macOS) toggles the active row from the search field. The footer
  hint names that modifier instead of the old broken "Tab to unpin".
- **Shared dialogs:** `lib/booking-dialog.js` owns the booking and cancel
  dialogs, the member profile and resource-interval lookups and the basket
  calls. A view passes a *host* (`doc`, `root`, `session`, `fetchJson`,
  `portalOrigin`, `webAddress`, `isPanel`, `closePanel`, `reload`, `showSuccess`,
  `ownCoworkerId`). `openBooking` takes either `booking` + `side` (the overview's
  gap buttons) or `startStamp` (a free slot). Call `reset()` when the session
  changes. Load it before the view that uses it, including in `overview.html`.
- **Layout:** in Caro, `.wg-head` (sticky) and `.wg-cols` are grids with the same
  `var(--wg-axis) repeat(7, minmax(max visible daily lane count * 30px, 1fr))`
  template inside one scroll box, so they stay aligned and the grid scrolls
  sideways instead of squeezing lanes below 30px. Each day's resource tracks
  are weighted by that resource's peak concurrent usage plus one spare (up to
  `Allocation`); all blocks in a resource/day use the same lane denominator.
  Machine names are vertical text (`writing-mode: vertical-rl`, reading top to bottom, anchored at the top, as are the names inside blocks) with
  an absolute `max-height` (a percentage did not truncate reliably after a
  re-render). In Yannik Kiosk, `.wg-h-head`, `.wg-hdayhead` and `.wg-hrow` share the
  `var(--wg-axis) minmax(calc(var(--wg-hours) * var(--wg-hour-width)), 1fr)`
  template; resource names and day titles stick to the left, each row's height
  is its visible lane count times `--wg-lane`, and `.wg-scroll.is-horizontal`
  transposes block, event, now-line, ghost and cursor positioning. The body
  re-renders on every state change, so `renderBody` restores the scroll position.
  The week overlay is top-aligned from 641px up: the horizontal grid is often
  much shorter than a large viewport, and centering it leaves a floating band in
  the middle of the screen.
- **Backdrops:** every overlay and dialog dims the portal with `rgba(0, 0, 0,
  0.72)`–`0.75` (`.onejob-overview-backdrop` 0.75, the menu sheet 0.75, the
  quick pick and keyboard help 0.72, the overview shadow root's
  `.onejob-keyboard-dialog::backdrop` and `.booking-dialog::backdrop` 0.72 and
  0.75). Keep them that dark: a lighter veil made the week grid hard to tell
  apart from the portal calendar behind it.
- **Tests:** `tests/weekgrid.test.mjs` covers the week range, window growth, ownership,
  midnight splits, linked/own/reserved flags, capacity lanes, remaining-unit
  booking and `slotAt`, plus a source-level guard that Yannik Kiosk transposes the
  one shared renderer/model rather than growing a duplicate grid. The view is
  checked in `tests/fixture.html` (extra bookings for several machines): open it,
  click *Week view*, click a free slot to book and an own booking to cancel.

## Calendar day grid

- **Placement:** `ensureDayGrid()` runs from `ensureNav()` right after
  `ensurePinsBar()`, so the grid's `.container` wrapper can be mounted under the
  pins wrap with `mountStrip(wrap, main, pinsWrap)`. `mountStrip` is the old
  `mountPinsBar` generalised: a block `<main>` gets the strip as a child, a
  flex/grid `<main>` (the personal pages) gets it just above `<main>`, and the
  optional `after` keeps the day grid below the pins.
- **Scope:** only a *single-resource calendar* — a bookings `calendar` route
  while `currentPinnedId()` is set. It is deliberately not shown on group, type
  or `/all` calendars: the booking feed has no resource filter, so a multi-
  resource grid would need the resource list and an average that is not what
  availability means here. `dayGridPin()` also returns the name/group/type for
  the pin marker.
- **Setting:** the popup's *Resource availability* toggle writes
  `settings.dayGrid` (default `config.dayGrid.enabled`). `ensureDayGrid()`
  treats it like having no pin and removes the card, so the toggle takes effect
  on the next ensure pass without a reload. *Luma events in availability grid*
  writes `settings.dayGridEvents` (default `config.dayGrid.events`); off means
  no fetch and no event strips, with the booking grid unchanged.
- **Window:** `lib/stats.js::dayGridRange` starts at midnight today and goes
  `config.dayGrid.daysBack` days back and `daysAhead` days forward (0 + 28 =
  28 columns: today plus the next 27 days). Week labels still group the columns
  by their Monday-start calendar week, so the first and last label can span a
  partial week. The window is anchored to today, not to the week the calendar
  shows, so browsing weeks does not move or refetch the grid; the daily ensure
  signature includes the date so the window rolls forward at midnight.
- **Model:** `lib/stats.js::dayGrid` clips each booking to the window, splits
  it across the local days it touches and draws every segment as a continuous
  exact-time block. `start`/`end` are the drawn day segment, clipped to the
  visible `config.dayGrid.hourFrom`–`hourTo` axis (06:00–24:00 by default);
  `rawStart`/`rawEnd` stay the whole booking for tooltips. `top` and `height`
  are percentages of that axis in local wall-clock hours, including its
  shorter or longer length across a DST change. `assignDayLanes()` puts
  overlapping blocks in side-by-side lanes, but
  only within one overlap cluster: a later non-overlapping block keeps the full
  column width. The model also merges all booking and reservation spans and
  returns the exact `free` intervals between them; the view uses those for the
  "Next free" summary instead of asking the member to decode shaded cells.
- **Data:** one `GET /en/bookings/fullCalendarBookings?showAll=&includeEventBlocks=true&start=…&end=…`
  per page (without `includeEventBlocks` the feed carries no `event: true`
  records), with the `AUTH_TOKEN` bearer token and the same headers as
  `fetchGroups`; records go through `S.normalizeRecords(payload,
  O.parseTimestamp, { perResource: true })`. The `event: true` copies the
  normaliser drops are kept on the pinned resource as
  `state.dayGrid.eventBlocks` and merged into the reserved spans in
  `mergedDayGridReserved()` (deduped by span, events feed first); like the week
  view, a copy whose title only repeats the machine's name is labelled "Event".
  Everything stays in memory (`state.dayGrid`); no new storage key. A failed
  fetch renders an empty grid with a "Bookings unavailable" note and retries
  after 60 s; responses for a superseded key are dropped.
- **Capacity:** `G.resourceListFromPayload` keeps the published resource's
  `Allocation` (default 1) and cache format v4 stores it with the resource list.
  `dayGridPin()` passes it into the model. A reserved event blocks the whole
  resource, so it enters the sweep and lane layout with `unitCount = capacity`
  while keeping `count = 1` (otherwise the shared tooltip would invent
  "N bookings in this slot"). If the menu is off or an older cache
  is in use, `ensureDayGrid()` lazily refreshes the resource list (at most once
  a minute); until it lands the grid conservatively treats the resource as one
  unit.
- **Linked bookings:** the feed repeats one booking once per linked resource,
  with the same `id` and `isLinked: true`. The grid therefore filters by the
  pinned resource *before* deduping by id. Without that order the primary
  record (another resource) wins the dedupe and the pinned resource's time
  looks free. Block tooltips use `OneJobWeekGrid.blockTooltip`, the same
  formatter as Caro Week View (resource, time, booker, own/linked wording).
  The statistics screen keeps the default global dedupe.
- **Luma events:** `loadDayGridLuma()` asks the background worker for
  `onejob:luma-events` (the same message the overview uses), normalises the
  entries with `O.normalizeLumaEvent` and passes `{ start, end, name }` into
  `S.dayGrid({ events })`. They are drawn as narrow exact-time strips at the
  right edge of the day column; their tooltip is `OneJobWeekGrid.eventTooltip`,
  the same start-time-plus-name format as Caro Week View, and the day column's
  own tooltip appends the same Luma event text so a thin strip is not the only
  place to read it. They never count as busy or change the free intervals. Gated by
  `settings.dayGridEvents` alone (the popup's *Luma events in availability
  grid*), so turning the overview's events off leaves the strips in place;
  content.js only runs on the portal, so the origin check the overview needs
  (`lumaAvailable()`) is not repeated here. The list is space-wide, so it is
  fetched once per document and cached by the worker for 5 minutes.
- **Own bookings:** `loadDayGridMine(pin)` fetches `/api/public/bookings/my`
  for the same window (paged; naive local `FromTime`/`ToTime` via
  `O.toQueryTimestamp`) and passes the records' `{ id, resourceId, start, end }`
  into `S.dayGrid({ mine })`. Own blocks are green. No extra setting: it
  follows the session token, and the endpoint is the same one the overview's
  My bookings card uses. A mine span missing from the calendar feed is still
  drawn because it blocks the resource.
- **Finished bookings are not in that endpoint.** Nexudus documents it as
  returning the member's *active* bookings, so a booking that ended yesterday
  is never in the response. The grid therefore also recognises the member's
  own rows in the calendar feed it already fetches (`normalizeRecords` keeps
  `coworkerId`/`coworkerName`): the first `/api/public/bookings/my` record
  that names its coworker tells it who the member is (`state.dayGrid.me`,
  passed as `S.dayGrid({ me })`), and a record of the pinned resource whose
  `coworkerId`/`coworkerFullName` matches is marked. A booking id in the
  `mine` list marks the record too, which is what covers a *linked* booking:
  the feed repeats it once per resource under the same id while `my` names
  the primary resource only. If `my` is empty (no active bookings) there is no
  identity to learn and finished bookings stay unmarked.
- **Rebuild key:** `dayGridKey()` = pin id + window start day + data revision +
  visible week. The `MutationObserver` schedules an ensure pass for every DOM
  mutation, so the grid must not be rebuilt unconditionally; `revision` only
  changes when a fetch lands.
- **Click:** every day column links to that day's week — the current query
  with `start`/`end` set to Monday 00:00 → +7 days and `onejob-resource`
  re-added — so middle-click/new-tab work. A plain click writes the full pin
  marker (`rememberPinnedResource`) and does `history.pushState` + a
  `PopStateEvent`, the same mechanism `page.js` uses for the ◀ ▶ buttons;
  `page.js`'s patched `pushState` is not involved (the content script has its
  own `history` wrapper), but the URL stays a calendar URL of the pinned type,
  so nothing is rewritten. If a future portal stops reacting to the dispatched
  event, switch the handler to `location.assign(day.href)`.
- **Rendering:** one CSS grid,
  `max-content repeat(28, minmax(18px, 1fr))`: week labels span seven columns,
  then a weekday row (`Mon` … `Sun` from one `en-GB` short-weekday formatter),
  then a 06:00–24:00 scale column plus the 28 tall day columns, then day-of-month
  numbers at the bottom. 18px is the narrowest column that still fits a
  three-letter weekday; wider windows distribute the spare width across the
  columns. The weekday and date spans share `headerCell()` in
  `renderDayGrid()` (so `is-today`, `is-weekend`, `is-visible-week` and the
  full-date `title` stay in step). The week whose Monday is in the calendar
  URL is tinted across its seven day columns and labels (`is-visible-week`),
  whether it was reached by clicking a column or by the portal's own week
  navigation. Saturday/Sunday columns are slightly quieter and today's
  labels and numbers are `--bs-primary`; past columns are only dimmed when
  empty of busy context. The card scrolls horizontally instead of wrapping
  when 28 columns no longer fit.
- **Blocks and scale:** day columns are `--onejob-daygrid-height` (192px) tall
  with faint hour lines every six visible hours. Regular bookings use the portal
  primary colour, own bookings `--bs-success`, workshop reservations an orange
  repeating-linear-gradient hatch, linked bookings an inset ring, and Luma
  events a 2px emphasis-coloured strip at the right edge. Dark theme uses the
  same Bootstrap variables; no hardcoded `#0d6efd`.
- **Now and summary:** today carries a translucent elapsed-time overlay whose
  bottom edge is the current-time line; pointer events pass through it so
  block tooltips still work. `nextDayGridFreeGap()` picks the first model
  `free` interval with at least 30 minutes left after now. The line reads
  `Next free: now – tomorrow 08:00`, `today 14:00–18:00`, or the exact
  weekday/date for later gaps. `scheduleDayGridSummary()` refreshes the summary
  and the elapsed overlay at minute boundaries while the page stays open,
  without refetching or rebuilding the grid.
- **Tests:** `tests/stats.test.mjs` covers the 28-day future window and partial calendar-week grouping,
  exact-time blocks on the 06:00–24:00 axis, midnight splits and clipping,
  overlap lanes and cluster widths, free
  gaps, multi-unit capacity, empty data, Luma strips, own/linked bookings,
  reservations and the `daysBack`/`daysAhead` overrides. `tests/fixture.html` keeps an incoming
  `?onejob-resource=<id>` when it rewrites the URL, so the pinned calendar
  (and the grid) can be opened directly.

## First-run onboarding

- The tour is a **feature tour**, not a menu tour: intro → pin one machine →
  the pinned calendar's availability grid → Caro Week View → Booking Overview →
  the toolbar settings → quick open and keyboard help → Resource statistics.
  `src/lib/tour.js` is the card; `content.js::tourSteps` owns the conditional
  steps. The pin step is **blocking**: `step.blocked` disables
  *Next* (and ArrowRight) until `state.pins` is non-empty, so the availability step
  always has a machine to follow. `togglePin` records the machine pinned during
  that step in `state.tourPinId` and advances; `tourPin()` prefers it over the
  active or first pin. The pin step stays in the array even when a pin already
  exists, so the step count stays consistent across the page change, and it adapts:
  `tourPin()` makes it point at that chip (never at a menu pin button, which
  would unpin) and *Next* is enabled. The tour always starts at step 1; only a
  resumed tour starts further in, and `tour.js` hides Back up to `startedAt` so
  the steps before it cannot be reached. The pin step is dropped when
  `tourGroup()` finds nothing to pin, and the availability step when *Bookings
  availability* is off. The Caro Week View steps are omitted when that feature is
  switched off or no usable scope exists; the quick-open step adapts when
  single-key shortcuts are disabled.
- No backdrop. The targets sit inside the portal's navbar, our dropdown and the
  overlays' shadow roots, so darkening the page needs z-index surgery on
  React-rendered ancestors. The card floats next to the target and the target
  gets `.onejob-tour-target` (outline + pulse, which respects
  `prefers-reduced-motion`). `tour.js` **also sets an inline outline**, because
  `portal.css` does not reach a target inside the overlay's shadow root; the
  class is kept for the pulse. Restore the previous inline values on clear.
- The card is capped to the viewport height and scrolls internally; longer
  steps must keep their actions reachable on short screens.
- Step targets are **getters**, called on every 250 ms position tick: `fillMenu`
  rebuilds the rows whenever pins or the route change, and the overlays
  re-render, so a stored element reference goes stale.
  `lib/tour.js::place()` and `center()` are pure and covered by
  `tests/tour.test.mjs`.
- The availability step (internally still `heatmap`) is **one step with two states**. Without `#onejob-day-grid`
  it points at the active pin chip, says only where the tour is going ("Next
  stop: <machine>'s calendar…") and its primary button writes
  `onejob:tour-resume` (`sessionStorage`, `{ version, step, at }`), calls
  `rememberPinnedResource(pin)` and `location.assign(tourPinHref(pin))`. The
  full legend (Luma strip, green block, orange hatch) is only shown once the grid is on
  screen — explaining it before the page change read as if it had already
  happened. The next page consumes the marker in `maybeStartTour` and starts at
  the same step index (`startIndex`), so Back still works. The marker is
  ignored after 30 s or when the step no longer exists;
  clicking the chip by hand during the step also writes it. The pin's href is
  built from `state.pins`, **not** from the chip element, so pinning a machine
  in step 2 does not race the strip's re-render.
- `tourPinHref()` mirrors `renderPinsBar`'s link (`U.bookingHref` with the pin's
  own type/group and the current `start`/`end`). Menu rows carry
  `data-resource-id` so the pin step can find its row without parsing
  `onejob-resource` out of the link (the page world patches `URLSearchParams`,
  and the fixture runs content.js in the page world).
- A step's `enter` runs before its target is looked up. `openTourMenu()` prefers
  the navbar item only when `isVisible()` — below 1200 px the portal hides the
  navbar but leaves the DOM in place, and the tour must use the dock's sheet
  instead. The sheet renders the same `renderMenuContent`, so the selectors
  carry over.
- Overlay steps call `openOverviewOverlay({ fromTour: true })`,
  `openWeekOverlay({ fromTour: true })` or `openStatsOverlay({ fromTour: true })`:
  the `fromTour` flag skips their `state.tour?.end(...)` and sets
  `aria-modal="false"` on the panel, because the tour card lives outside it and
  there is no focus trap. `onEnd` restores `aria-modal="true"`. Each overlay
  step's `leave` closes its screen on every exit (Got it, Back, Skip), so the
  tour always ends back on the calendar.
- `openOverlay` is a promise queue with a generation counter. The tour can ask
  for the statistics screen while the overview's stylesheet is still loading,
  and a queued or in-flight open must not resurrect a screen the member closed
  (`closeOverlay(true)` bumps the generation; the replacement path inside
  `openOverlayNow` passes `false`).
- `missingMs` per step: 1 s by default, 4 s for the overview, 10 s for the week
  grid and statistics screen (13 months of fetches). While a target is missing
  the card stays up, centred, instead of ending the tour; `centered: true` steps
  (the settings preview and quick-open guide) skip target lookup entirely.
  `step.render(container)` fills
  `.onejob-tour-figure` — that is how the settings preview shows
  `config.onboarding.settings` with the live `state.settings` values. Keep that
  row list in step with `popup.html`; `tests/popup.test.mjs` checks the labels.
  The quick-open figure has a button that opens the real picker even when
  single-key shortcuts are off; dismissing its dialog with Escape returns to
  the same tour step.
- `settings.onboardingVersion` (`onejob:settings`, default 0) is the seen marker;
  `config.onboarding.version` is the current tour. Bump the config value to show
  the tour again after a rewrite. It is written **when the intro is shown**, not
  when the tour ends: clicking a resource name mid-tour navigates away, and that
  is the exact habit the tour is about, so it must not make the tour restart on
  every page. A resumed tour bypasses the seen check but still consumes the
  marker once.
- There are two ways back in: *Replay* in the popup writes `onejob:tour-request`
  (`Date.now()`), which `content.js` consumes on load and on
  `chrome.storage.onChanged` (reset to 0, so it runs once); the **Feature tour**
  row in the One Job menu calls `startFeatureTour()` directly in the current
  page. Both force the tour even when it was already seen. The popup refuses
  with a hint while the One Job menu is switched off, since the pin step opens
  it.
- A normal start waits (without marking itself seen) until groups have loaded and
  the navigation is on screen; a resumed start waits for `#onejob-day-grid`
  instead, and `start()` schedules it before the group fetch so the calendar page
  does not wait on the menu. Someone with pins already is marked seen without a
  tour.
- Escape, Skip and a click outside the card end it; `onDocumentClick` ignores
  clicks on the card, and the card's `ignore` selector covers the nav item, the
  menu, the sheet, the dock, the overview items, the strip **and
  `.onejob-overview-overlay`, `.onejob-picker` and `.onejob-keyboard-dialog`**
  (shadow-root clicks retarget to the host inside it). Escape in either native
  dialog is left for that dialog to dismiss, keeping the tour open. Pinning
  during the pin step advances to the availability step.
- `tests/fixture.html?tour=1` forces the tour; without the parameter the fixture
  store counts it as seen. The dev server cannot answer the portal route the
  availability step navigates to, so `?onejob-resource=<id>` is how the post-resume
  state is checked. `tests/screenshots.html` always marks it seen.

## Where is Paul? (Easter egg)

- The last row of the One Job menu's support section opens a radar scope
  (`openRadarOverlay()` → `kind: "radar"`, stylesheets `overview.css` +
  `radar.css`), and **G** (`config.radar.shortcut`) opens it from anywhere. The
  key sits in `GLOBAL_KEYS`, in the keyboard help and as a hint on the menu row,
  so the week view's *Category* scope button, which also preferred `g`, takes
  the next free letter (`modeShortcut()` in `weekgrid-view.js`).
- `lib/radar.js` is a boids model: Paul is the leading bird touring random
  waypoints, and every person separates, aligns and gathers with neighbours
  while following **the nearest neighbour ahead that is nearer to Paul than
  they are** (Paul himself when nobody is in sight), plus a weak standing pull
  toward Paul (`paulPull`). Both matter: following Paul directly gave one tight
  knot, following any neighbour let strings of people drift along the edges of
  the area. Some people lose heart for a few seconds (`hangBackChance`), which
  is what splits the crowd into sub-flocks. Separation is soft, so blips may
  overlap. Nothing is scripted. `tests/radar.test.mjs` checks that the crowd
  stays near him in loose groups, splits and recombines, never leaves its
  area and does not queue along the walls.
- The area is `state.area`: the unit disc (`{ shape: "disc" }`) or a rectangle
  with half-extents `{ x: width / height, y: 1 }`. `setArea()` rescales the
  dots so they keep their place on screen. A rectangle is a real rectangle —
  stretching the disc per axis draws an ellipse, which is the bug this replaced.
- The model is seeded and deterministic (`create({ seed })`). `blipCharge()`
  gives every dot the same phosphor decay: 1 as the beam crosses it, then
  `exp(-since/persistence)` until the next pass. `angleOf()` measures clockwise
  from 12 o'clock so a blip peaks exactly under the beam (a conic gradient
  starts at the top too; plain `atan2(y, x)` would be a quarter turn out). Paul
  and the people fade and glow identically and share one colour; Paul's dot is
  a little larger (`.radar-dot.is-paul`), and there is no label on his dot.
- `lib/radar-view.js` rolls a random 1–200 people each time it opens
  (`config.radar.seekers` is the range) and draws one dot per person, thinned
  above `DOT_CAP` so each blip stands for a handful (`--weight`). Two
  independent switches in the console set the view: **Scope** (rings, beam and
  glow on or off, class `is-scopeless`) and **Circle / Full** (the area the
  crowd moves in, class `is-full`). There is deliberately no Ping or Pause:
  the loop pauses on `visibilitychange` and starts on a still frame under
  `prefers-reduced-motion: reduce`, with a notice.
- Scale is uniform: half the scene's height is one model unit, so nothing is
  stretched. In Full the rings and the beam are circles sized to the screen's
  diagonal (`--radar-diag`), so the outer ring circumscribes the overlay and
  the beam lights every edge; `--radar-k` keeps their line weight constant.
  Dots move with `transform` (not `left`/`top`) so the loop stays on the
  compositor, and their glow comes from a `--charge` custom property. Keep the
  loop's `dt` clamped — a backgrounded tab must not age the model by the gap.
- The toggle buttons must exist before `applyToggles()` labels them; calling it
  while the shell is still being built left them blank until the first click.
- The view is mounted only in the portal overlay, so it is checked in
  `tests/fixture.html` or the screenshots harness: mount `OneJobRadarView` in a
  shadow root with `overview.css` and `radar.css`, and try all four
  combinations. There is no store screenshot and no popup row for it.
- The scope's own palette is MotionLab blue (`#2684C4`), not the portal's brand
  orange: `--radar-paul` is a lighter tint (`#6fb6e8`) so the dots glow on the
  dark screen, and every line, glow and beam stop is `rgba(38, 132, 196, …)`.
  Change them together; the radar is the one screen that does not take its
  colours from `--bs-*`. A plain
  `python3 -m http.server` lets the browser cache old scripts between edits;
  serve with `Cache-Control: no-store` when iterating.

## Release notes

- The changelog is the single source. `scripts/make-release-notes.mjs` parses
  every `## [x.y.z] - date` release into `src/lib/release-notes.js` (generated,
  committed, do not edit): the `**Summary**` bullet list written for members,
  then the detailed sections with their bullets unwrapped onto single lines.
  Blank lines inside a bullet list do not end it — the parser skips ahead to
  the next `- `. Repeated section headings (1.2.0 has two Fixed batches) merge
  into one. `npm run notes` regenerates; `tests/release-notes.test.mjs`
  compares the file byte-for-byte with a fresh render, so a changelog edit
  without a regeneration fails the tests.
- `src/lib/release-notes-view.js` renders for both surfaces: `mountPage` into
  the standalone page (newest release expanded, the rest behind `<details>`)
  and `openWhatsNew` as a native `<dialog>` in the portal. The dialog carries
  the keyboard-help dialog's base class on purpose: the shortcut handlers
  (`K.isInDialog`, `K.isHelpDialog`) then treat it as a dialog for free. Its
  bullets go through `inlineMarkdown`, which escapes everything and only
  re-emits `**bold**`, `*italic*`, `` `code` `` and http(s) links.
- `summaryFor()` is what a member reads: the curated summary when the release
  has one, otherwise the first bullets of the first non-empty section
  (preferring Added). Summaries are required on the newest release — the test
  enforces it — because that is the text the after-update dialog shows.
- The after-update flow: the background worker's `chrome.runtime.onInstalled`
  listener (reason `update` only) writes `onejob:notes-request` and
  `onejob:notes-from`. The content script reads them on the next portal visit
  and, after `config.releaseNotes.whatsNewDelayMs`, opens the dialog with the
  summaries of every version since `notesFrom` (semver compare, capped at
  `maxVersions`). The marker is consumed **when the dialog opens**, not when
  it is read: a first visit belongs to the feature tour, so while the tour
  will run, is pending or is running the marker stays in storage for the next
  visit. The tour needs the One Job menu, so with the menu switched off the
  dialog does not wait for it.
  Two portal tabs can both open it; that beats losing it to a fast tab close.
- Opening the page from the portal is a plain `window.open` of
  `chrome.runtime.getURL("release-notes.html")` — content scripts have no
  `chrome.tabs` — which is why the html is in `web_accessible_resources`. The
  popup uses `chrome.tabs.create` instead and does not need the entry.
- `releasesAfter` with an empty `from` returns only the newest release: an
  update marker without a parseable previous version shows one version, not
  the whole history.

## Luma events

- Mirrors the Django app's `Space.luma_source` + `SpaceMembership.show_luma_events`.
  `config.luma.source` is a public Luma user (`usr-…`) or calendar (`cal-…`)
  API ID, or any luma.com URL containing one; `config.luma.enabled` only seeds
  the popup toggle (`settings.lumaEvents` in `onejob:settings`).
- The popup's *Luma events in overview* row (`settings.lumaEvents`) is
  the only switch for the overview's event cards; the overview header has no
  toggle. `onStorageChanged` re-reads the setting, so changing the popup updates
  an open overview without a reload.
- `lib/luma.js::parseSource` extracts the ID. The list endpoints are
  `/user/profile/events-hosting?user_api_id=…&period=future` and
  `/calendar/get-items?calendar_api_id=…&period=future`, with
  `pagination_limit` + `pagination_cursor`, following `has_more`. No API key.
  The documented `public-api.luma.com` is calendar-scoped and needs Luma Plus,
  so do not switch to it.
- **Only `background.js` may fetch Luma.** `api.luma.com` only allows
  `https://luma.com` as a CORS origin (`vary: Origin`, no `*`), and content
  scripts are subject to CORS, so the in-portal overlay could not call it. The
  service worker uses the `https://api.luma.com/*` host permission instead.
  Both the page and the overlay ask it via `chrome.runtime.sendMessage`
  (`onejob:luma-events`, `onejob:luma-description`).
- List responses are cached in the worker for 5 minutes (`config.luma.cacheTtlMs`),
  descriptions for 1 hour (`detailCacheTtlMs`), mirroring the Django cache.
  The overview's *Refresh* button passes `force: true`; the 60 s auto-refresh
  reuses the cached list.
- Luma entries are `{ api_id, event: { api_id, name, start_at, end_at, url,
  geo_address_info } }`. `start_at`/`end_at` are UTC instants and go through
  `parseTimestamp` like the portal feeds. `event.url` is a slug, not a full URL.
- Luma events are **space-wide**, not tied to a resource, so `buildModel` merges
  them into every pinned card and `buildMyBookings` merges them into the
  My bookings card. `MAX_LUMA_EVENTS = 10` per card mirrors the web app's
  `MAX_EVENTS`; `lumaCount` counts unique events (they repeat across cards).
  `markOwnedBookings` never links them.
- They render with a purple *Event* badge (`badge-luma` / `booking-luma`) to
  stay distinct from the orange *Reserved* resource events, like the web app's
  `.badge-event-luma`. The description is fetched on first expand and flattened
  with `lib/luma.js::flattenDescription` (ProseMirror/TipTap), matching the
  Django `_rich_text_to_plain`; the *View event on Luma ↗* link is absolute.
- `background.js` only describes event IDs present in its last list cache (when
  one exists), like the web app's description endpoint, and rejects IDs that do
  not match `[A-Za-z0-9_-]+`.
- A Luma failure is non-blocking: `state.lumaError` adds "Luma events" to the
  overview warning while bookings keep rendering.
- Safari supports `background.service_worker` in MV3, and `importScripts` is
  fine because the worker is a classic script (no `"type": "module"`).

## Gotchas

- The popup's **Portal calendar** switch (`settings.portalCalendar`, default
  on) hides the portal's own calendar chrome on bookings routes:
  `applyPortalCalendarVisibility()` keeps one static `<style>` in the head and
  toggles the `onejob-no-portal-calendar` class on `<html>` (re-evaluated in
  every `ensureNav()` pass, since SPA navigation does not reload). The portal's
  bookings page nests everything in one classless wrapper inside `<main>`:
  its children are the menu (a div around `header.fixed-header` — it must
  stay), the filter toolbar (type, book from/until, filters, View) and the
  `<section>` with the calendar header (week range, prev/next) and the card
  that a bare `.fc` rule leaves behind as a dark empty block. The rules hide
  `.fc`, `section:has(.fc)` and `.onejob-portal-calendar-toolbar`; the toolbar
  cannot be selected in CSS (it would need a nested `:has()`, which the spec
  forbids), so the ensure pass marks the section's previous sibling in JS —
  never an element containing `header`/`nav` or an `onejob`-id element. All
  hiding is `display: none`, never removal, so React never notices, hidden
  `.fc-timegrid-col` nodes stay countable for `page.js`'s `,` `.` week
  stepping, and the strips keep their anchors.
- The initial rewrite must be synchronous in `content.js` (`document_start`,
  before the SPA reads the URL). `page.js` covers everything after boot.
- Settings are mirrored into the page's `localStorage` (`onejob:settings-cache`)
  so the synchronous rewrite can respect the toggle; `chrome.storage` is the
  source of truth.
- Never fetch the resources endpoint with `credentials: "include"`: the API
  allows the portal origin via CORS and the bearer token is enough.
- The API host is per space (`<webAddress>.spaces.nexudus.com`); the manifest
  host permission is the wildcard `https://*.spaces.nexudus.com/*`.
- The injected `<li>` lives inside a React-rendered `<ul>`; a MutationObserver
  re-inserts it if React removes it. Keep `ensureNav()` idempotent and cheap —
  it runs on every DOM mutation (debounced) and on a 1 s fallback timer.
- `renderMenuContent()` feeds both the desktop dropdown and the mobile sheet.
  Its order is deliberate: Booking Overview, Quick Pick Resource and Caro Week
  View (`menuAction()` rows), the collapsed Resources browser
  (`state.resourcesMenuOpen`, not persisted), then Resource statistics,
  Keyboard shortcuts, What's new and Feature tour. Do not reintroduce a separate overview
  nav item or dock button. The rows show single-key hints only while that
  setting is on; Alt+O/Alt+S still work independently. Menu keyboard support is
  the lightweight `onMenuContentKeydown` roving focus (ArrowUp/Down/Home/End,
  Escape restores the trigger); Safari support ruled out newer popover/focusgroup
  APIs. Only the dropdown sets an explicit grid track count (its width is
  content-driven). Sheet columns use the CSS `auto-fill` fallback.
- `src/lib/*.js` must stay dependency-free and side-effect free (they are
  loaded in both worlds and in the tests).
- `page.js`'s `URLSearchParams` override only affects the page world. In the
  real extension `content.js` is isolated, so its group highlighting is
  unaffected; in `tests/fixture.html` both run in the page world, so the active
  group may show as “All …” while a resource is pinned.
- Safari support comes from `safari-web-extension-converter`; avoid APIs that
  Safari's MV3 does not implement (no `world` in content scripts, no
  `declarativeNetRequest` tricks). The page-world injection uses a plain
  `<script src>` tag for this reason.
