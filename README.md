# Members portal, you had one job

A small Safari / Chrome extension that improves the MotionLab.Berlin Nexudus
members portal (<https://members.motionlab.berlin/motionlabberlin>). Every
Nexudus space lives on its own domain, so the build is tied to one portal; see
[Using it on another space](#using-it-on-another-space) to retarget it. See
[CHANGELOG.md](CHANGELOG.md) for the version history.

It does eight things:

1. **The One Job menu.** A new **One Job** item next to *Bookings* collects the
   extension's entry points: Booking Overview, Quick Pick Resource, Caro Week
   View, Yannik Kiosk View, Resource statistics, keyboard help and the feature
   tour. Its nested
   **Resources** section lists every bookable resource type and group
   (Machines › CNC Machining, Labs › Outdoor Lab, …). Clicking a group opens its
   machines; the *Show all* row at the end of that list opens the whole group's
   calendar, so one click replaces *Bookings → Machines → Filters → Group →
   Close*. Below 1200 px the portal swaps the top navigation for its bottom
   dock, so the extension adds a **One Job** button there that opens the same
   menu as a bottom sheet.
2. **Pinnable resources.** Click a group under **One Job → Resources** and press
   the pin icon next to a resource (for example *OLSK Large CNC*). Pins sit in a
   strip at the top of every portal page, just below the navigation, so they are
   visible without opening the menu; the menu itself no longer repeats them.
   The **P** quick-open picker also has a Pin/Unpin action for its selected
   resource.
   Clicking a chip opens the calendar with **only that resource**, so there is no
   horizontal scrolling through every machine of the type, and the pin icon on
   the chip unpins it. While one resource is shown alone, the strip ends with
   *Show all CNC Machining*, which keeps the category in view instead of jumping
   to the first resource of the whole type. The first time you open the portal, a
   short tour pins one machine, shows its availability grid, Caro Week View and
   its Yannik Kiosk layout, the overview booking tools, settings, the live quick
   picker and keyboard help (the radar is deliberately left out);
   **Feature tour** in the menu or *Replay* in the popup brings it back.
3. **Pinned resources overview.** An overview shows every pinned resource as a
   card with its bookings and workshop reservations for the next 14 days,
   grouped by day like the widgets in the Always in Motion dashboard. A
   **My bookings** card above them lists only your own bookings across every
   resource. Your booking titles link to their portal booking page, and the
   **My bookings** title links to the portal's My Bookings page. Workshops
   appear with a *Reserved* badge and can be expanded for details. Hovering a
   booking or a reservation shows a **+** before and after its title, only where
   the resource is free — not when the next row starts exactly when this one
   ends: the left one books the resource so the new slot ends when that one
   starts, the right one so it starts when that one ends. The dialog only asks
   for the duration, shows the times and price the portal quotes, and creates
   the booking through the portal's own checkout. Your own rows also carry a
   **×** that cancels the booking with one of the portal's cancellation reasons;
   see [Booking from the overview](#booking-from-the-overview).
   Open it from the **Booking Overview** row in the **One Job** menu, which shows
   it in an overlay inside the portal (Esc, the × button or a click on the
   backdrop closes it), or with **O** anywhere on the portal page (**Alt+O**
   also works); the toolbar popup opens the same
   overview as a standalone page in a new tab. Each card's title links to the
   single-resource calendar, and its × button unpins the resource.
4. **Resource statistics.** The **One Job** menu has a **Resource statistics**
   row (or press **S**; **Alt+S** also works). It opens a screen with a
   daily heatmap for the last 12 months, every published resource colour-coded
   by booked hours per day, weekday and time-of-day charts, a booking-length
   distribution and summary tiles. Switch the period between 4 weeks, 3 months
   and 12 months; click a resource tile to open its single-resource calendar.
   Each group's expanded list also has a **Statistics** row under *Show all*,
   which opens the same screen scoped to that group.
5. **Calendar by default.** Bookings links open the calendar view instead of the
   list view. Picking *List* in the portal's own *View* dropdown still works and
   is remembered for the tab. The calendar header names the resource or
   category currently in view; a single resource's image sits at the right,
   and a multi-unit resource also notes its bookable units there.
6. **Resource availability.** A single-resource calendar has a 28-day
   availability grid under the pins: the next 28 days, with each day a
   continuous 06:00–24:00 column. Bookings and workshop reservations are
   drawn as blocks at their exact start and end times, so blank space is free
   time without decoding a colour scale. The line above the grid names the
   next free slot of at least half an hour, including when it is already open.
   The elapsed part of today is muted, with a line at the current time. Click a
   day column to open that day's week; the week in view stays tinted in the
   grid. Overlapping blocks sit side by
   side; on a multi-unit resource they take capacity lanes, and a time counts
   as unavailable only when every unit is booked. A workshop reservation uses
   every unit and therefore fills the column. Green is one of your own
   bookings, orange hatching is a workshop reservation, and a thin black strip
   marks a Luma event (when *Luma events in availability grid* is on) without
   making the machine busy. Bookings linked to the resource from another
   resource's booking count too. Tooltips use Caro Week View's wording,
   including the booker and any Luma event names. The popup's
   *Resource availability* toggle hides the grid and *Luma events in
   availability grid* hides the strips.
7. **No location prompt.** The portal asks for the browser location on every
   page load. Safari only remembers a denial for a day, so the dialog returns
   each visit; the extension hides `navigator.geolocation` from the page, which
   makes the portal skip the request instead of prompting. The popup's *Block
   location prompt* toggle turns this off.
8. **Luma events.** With the *Luma events in overview* toggle on, the
   pinned overview also merges MotionLab.Berlin's upcoming Luma events into
   every card and the **My bookings** card, with a purple *Event* badge.
   Expanding a row loads its description and links to the event on Luma, like
   the Django dashboard. The toolbar popup is the only place this is switched;
   the overview header has no events toggle of its own.

The ten toggles live in the toolbar popup; pins are managed from the strip at
the top of the page, the One Job menu's Resources section and the **P**
quick-open picker. The overview page uses the portal session the content
script mirrors into extension storage, so open the portal once while signed in.

```
Bookings ▾   One Job ▾   Store ▾   Memberships   Community
┌──────────────────────────────────────────────────────────────┐
│ PINNED  [ OLSK Large CNC (pin) ] [ E-Lab (pin) ]             │
└──────────────────────────────────────────────────────────────┘
              ┌──────────────────────────────────────────────┐
              │ Booking Overview                           O │
              │ Quick Pick Resource                        P │
              │ Caro Week View                             C │
              │ Yannik Kiosk View                          Y │
              │ Resources ⌄                                  │
              │   MACHINES      LABS          MEETING ROOMS  │
              │   All machines  All labs      All meeting…   │
              │   3D printing › E-Lab       › Meeting Rooms ›│
              │   CNC Machining › Outdoor Lab ›              │
              │ Resource statistics                        S │
              │ Keyboard shortcuts                         H │
              │ Feature tour                                 │
              └──────────────────────────────────────────────┘
```

## Flyer

A one-page flyer points members at the store listing; the QR code next to it is
`docs/screenshots/flyer-qr.png` (with margin, for screen) and `.svg` (for
print), both generated with `qrencode -l M -m 4` from the listing URL. Scan it
with a phone before printing, and regenerate both if the listing moves. The
feature list is the short, member-facing version:

- **Calendar by default** — and no more hunting in the Filters menu
- **Pin machines** — favourites on every page
- **Quick pick** — type a machine or page and go
- **Caro Week View** — machines side by side, one hour axis
- **Yannik Kiosk View** — the same grid, sideways
- **Availability** — look 28 days ahead for busy/free
- **Overview** — book the gap, cancel, see yours
- **Keyboard Navigation** — View and book quickly without the mouse
- **Statistics** — a year's heatmap
- **Space events** — don't miss another community dinner
- **No location prompt** — and other useful settings
- **Find Paul** – self-explanatory
- **Chrome extension** – works on every platform

Chrome Web Store: <https://chromewebstore.google.com/detail/members-portal-you-had-on/aihlalpjnkendifdcaganabhhlpbknbd>

## Screenshots

Shot on an invented space: the member, machine and booking names are made up.
`tests/screenshots.html` renders the same pages with stubbed extension APIs, so
the images can be regenerated without signing in. The popup image uses the
separate `tests/popup-screenshot.html` harness; add `?picker=1` to show the live
quick picker in the portal harness.

**The One Job menu** — extension features up front, with every resource group in
its Resources section:

![The One Job menu in the portal navigation](docs/screenshots/filters-menu.png)

**Quick open** — search pinned resources, categories and portal pages; pin or
unpin a resource from the picker without closing it:

![The quick-open picker](docs/screenshots/quick-picker.png)

**The availability grid** — on a pinned machine's calendar, exact booking
blocks over the next 28 days, with the next free slot named above:

![The availability grid under the pins on a single-resource calendar](docs/screenshots/calendar-availability.png)

**Caro Week View and Yannik Kiosk View** — compare the resources in a category
by day, with shared capacity lanes and bookings on one hour axis. Caro keeps
time vertical; **C** opens or selects it, while **Y** opens or selects the
horizontal Yannik Kiosk layout, which transposes the same grid so time runs
left to right. The header's Caro/Yannik switch (**V**/**Y**) changes layout
inside an open view:

![Caro Week View comparing CNC machines, with the layout switch showing Caro and Yannik](docs/screenshots/caro-week-view.png)

**The pinned resources overview** — your own bookings, then one card per pinned
resource. Hover a row for the **+** that books the free time beside it and the
**×** that cancels your own booking:

![The pinned resources overview](docs/screenshots/overview.png)

**Book the gap** — pick a duration, see the exact times and the portal's price,
and confirm:

![The book-a-gap dialog](docs/screenshots/overview-book-gap.png)

**With Luma events merged in** — the space's public events carry an *Event*
badge:

![The pinned overview with Luma events](docs/screenshots/overview-events.png)

**Resource statistics** — a 12-month heatmap, weekday and time-of-day charts,
and every resource colour-coded by booked hours per day:

![Resource statistics](docs/screenshots/statistics.png)

**Every resource at once** — busier resources are darker, quiet ones stay grey:

![Resource tiles colour-coded by booked hours](docs/screenshots/statistics-resources.png)

**The toolbar popup** — the toggles, the pin count, the overview link and the
tour replay:

<img src="docs/screenshots/popup.png" alt="The toolbar popup" width="320">

## Install

### Chrome / Edge / Brave

```bash
npm run build          # produces dist/chrome and dist/members-portal-you-had-one-job-<version>.zip
```

Then open `chrome://extensions`, enable *Developer mode*, choose
**Load unpacked** and select `dist/chrome` (or the `src` folder directly while
developing). Reload the portal tab afterwards.

You can skip the local build: every `v*` tag runs the tests, builds on Linux and
attaches that zip to a
[release](https://github.com/tiktuk/members-portal-you-had-one-job/releases). Unpacked
installs never update themselves, so repeat the last step for each release.

### Safari

Safari needs a signed app wrapper; Apple's converter generates it:

```bash
npm run build          # also runs safari-web-extension-converter (needs Xcode)
open "dist/safari/Members portal, you had one job/Members portal, you had one job.xcodeproj"
```

In Xcode run the **Members portal, you had one job (macOS)** scheme once. Then in Safari:
*Settings → Extensions → Members portal, you had one job* → enable it and allow it on
`members.motionlab.berlin`. The iOS project in the same Xcode project works the
same way if you want it on a phone.

## Using it on another space

Every Nexudus space lives on its own domain, so the manifest can only name one:
`members.motionlab.berlin` in `content_scripts.matches`, and
`https://motionlabberlin.spaces.nexudus.com/*` in `host_permissions` for the
space's API. The Web Store build stops there, because the permissions that a
"connect any portal" button needs — `scripting`, an optional `https://*/*` host
permission and a wildcard `https://*.spaces.nexudus.com/*` — are what the store
flags as overly broad and reviews slowly.

Another space forks this repository and changes four things, then builds its own
package:

| Where | What |
|-------|------|
| `src/lib/config.js` | `portal.origin` and `portal.webAddress` |
| `src/manifest.json` | `content_scripts[0].matches` and the `host_permissions` entry for the API |
| `src/lib/config.js` | `luma.source`, if the space has a public Luma calendar, and `geo`/`nav` defaults if it wants them |
| `src/manifest.json` | `web_accessible_resources[0].matches`, to the same portal origin |

`npm test` checks that the two manifest values and the config agree, so a
half-finished retarget fails before the build does.

The earlier implementation that let the popup add portals at runtime is kept on
the [`runtime-portals`](../../tree/runtime-portals) branch.

## Configuration

Everything tunable lives in `src/lib/config.js`. The popup's toggles are stored
in `chrome.storage.local`; `geo.blockPrompt` and `luma.enabled` below only seed
the *Block location prompt* and *Luma events in overview* toggles.

| Key | Meaning |
| --- | --- |
| `nav.label` | Text of the injected feature-menu item (default `One Job`). |
| `nav.resourcesLabel` | Text of the nested resource browser (default `Resources`). |
| `nav.overviewLabel` | Text of the booking-overview row in the menu (default `Booking Overview`). |
| `nav.pickerLabel` | Text of the quick-open row in the menu (default `Quick Pick Resource`). |
| `nav.helpLabel` / `nav.tourLabel` | Text of the keyboard-help and feature-tour rows. |
| `nav.stripGroupPrefix` | Show `3D printing` instead of `Machines: 3D printing`. |
| `nav.hideEmptyTypes` | Hide resource types that have no groups. |
| `defaultView` | View used by the injected links (`calendar`). |
| `geo.blockPrompt` | Default for the popup's *Block location prompt* toggle: hide `navigator.geolocation` so the portal stops asking for the location (`true`). |
| `resourceTypeOrder` | Column order of the menu. |
| `nav.resourceParam` | Query parameter used for single-resource links (`onejob-resource`). |
| `overview.shortcut` | Key combo that opens the overview overlay from the portal (`alt+o`). Matched on the physical key, so it works with Option layouts that type `ø`. |
| `overview.booking.presets` | Duration choices in the overview's booking dialog, in minutes (`[30, 60, 120]`). |
| `overview.booking.intervalMinutes` | Step of the duration field until the resource's own `IntervalLimit` is known (`15`). |
| `overview.booking.defaultMinutes` | Duration the dialog opens on, capped by the free gap and snapped to the interval (`60`). |
| `overview.booking.maxDurationMinutes` | Longest slot the dialog offers (`1440`, one day). |
| `stats.label` | Text of the statistics row in the One Job menu (default `Resource statistics`). |
| `stats.shortcut` | Key combo that opens the statistics screen from the portal (`alt+s`). |
| `radar.shortcut` | Single key that opens "Where is Paul?" from the portal (`g`); listed in the keyboard help and shown on the One Job menu row. |
| `radar.seekers` | Range the legend rolls its crowd from on every open (`[1, 200]`); one dot is drawn per person, thinned to 80 (`DOT_CAP` in `radar-view.js`) with each blip standing for its share. |
| `stats.defaultPeriod` | Period the screen opens with (`12m`); the buttons offer `4w`, `3m` and `12m`. |
| `stats.bands` | Booked-hours-per-day thresholds for the resource colour scale (`[0.5, 1.5, 3]`). |
| `stats.cacheTtlMs` / `stats.pastCacheTtlMs` | How long cached statistics stay fresh: 15 minutes for the current month, 24 hours for past months. |
| `weekGrid.enabled` / `weekGrid.machineColors` | Defaults for the popup's *Caro Week View* and machine-colours toggles (`true`). |
| `weekGrid.layout` | Default week-grid time-axis layout: `vertical` for Caro or `horizontal` for Yannik Kiosk. The in-view layout choice is stored per member. |
| `weekGrid.label` / `horizontalLabel` / `verticalShortLabel` / `horizontalShortLabel` | Display names of the week view and its two layouts. |
| `weekGrid.hourFrom` / `weekGrid.hourTo` | Initial visible hour axis of the week grid (`6`–`22`); it grows to include bookings outside it. |
| `dayGrid.enabled` | Default for the popup's *Resource availability* toggle (`true`). |
| `dayGrid.events` | Default for the popup's *Luma events in availability grid* toggle (`true`). |
| `dayGrid.daysBack` / `dayGrid.daysAhead` | Window of the availability grid on a single-resource calendar: 0 days before today and 28 after it, so today plus the next 27 days. |
| `dayGrid.hourFrom` / `dayGrid.hourTo` | Visible vertical axis of the availability grid (`6`–`24`). |
| `luma.source` | Public Luma user (`usr-…`) or calendar (`cal-…`) API ID, or a luma.com URL containing one (MotionLab.Berlin's user by default). Mirrors the Django app's `Space.luma_source`. |
| `luma.enabled` | Default for the popup's *Luma events in overview* switch (`true`). |
| `cache.groupsTtlMs` | How long resource groups are cached (6 h). |
| `portal.origin` / `content_scripts.matches` | The built-in portal. Change both, plus `portal.webAddress` and the manifest's `host_permissions` entry, to retarget the build (see [Using it on another space](#using-it-on-another-space)). |

The menu is built from the portal's own navigation (which resource types it
offers) plus `GET /api/public/resources/published/details` for the group and
resource names. Pins are stored in `chrome.storage.local` under `onejob:pins`.
The portal session used by the overview page is mirrored into `onejob:session`
(`{ accessToken, webAddress, origin, expiresAt, savedAt }`) whenever the portal loads
with a live `AUTH_TOKEN` cookie.

## How it works

The members portal is a React SPA served from `members.motionlab.berlin`; each
space's API lives on its own subdomain, `https://<webAddress>.spaces.nexudus.com`
(the generic `spaces.nexudus.com` host returns 500 for public endpoints).

- Booking routes are `/<webAddress>/bookings/<type>/<view>` where `view` is
  `list`, `calendar`, `floorplan` or `map`. The resource type is a slug such as
  `machines`, `labs` or `meeting-rooms`.
- The list/calendar views filter their resources by query parameters, notably
  `group=<exact GroupName>` and `type=<SystemResourceType>`. There is no
  resource-level query parameter, so the extension implements one itself.
- The SPA stores its session in a readable `AUTH_TOKEN` cookie (JSON with
  `access_token`), which is what lets the extension fetch resource groups
  without a background service worker.

The pinned overview page fetches `/en/bookings/fullCalendarBookings` (bookings)
and `/en/bookings/fullCalendarEvents` (workshops and other resource events) from
the space host with that same bearer token. Both payloads contain every record
in the range with a `resourceId`, so the page keeps the pinned resources and
groups the next 14 days into day sections; events get a *Reserved* badge and an
expandable description.

Both feeds return UTC instants, despite the `ignoreTimezone: true` flag on the
events. The page converts them to the browser's timezone, matching the portal
calendar and the web app: an `08:00Z` booking shows at 09:00 in Berlin, and a
`10:00Z` workshop at 11:00. The CLI uses the REST
`/api/bookings/fullCalendarEvents` endpoint, which returns a different
wall-clock value (`11:00Z`) and prints it without conversion, so its workshop
time is an hour early. The page refreshes every minute while it is visible and
can unpin resources without leaving the page.

The **My bookings** card fetches `/api/public/bookings/my` with the same token
and date window, follows `HasNextPage`, skips cancelled bookings, and shows the
resource name for each row. That endpoint returns naive local `FromTime`/
`ToTime` values, so they are used as-is (no timezone conversion). It loads even
when nothing is pinned.

Your own booking titles link to
`/<webAddress>/public/bookings/edit?id=…&resource_id=…` (the portal fills in the
rest), and the **My bookings** title links to
`/<webAddress>/user/activity/bookings`. Other members' bookings are shown as
plain text: the portal's edit page only opens bookings that belong to the
signed-in member.

Luma events come from the public web API the luma.com site itself uses
(`/user/profile/events-hosting` for a `usr-…` source, `/calendar/get-items` for
a `cal-…` one), so no API key is needed. Those endpoints only allow
`https://luma.com` as a CORS origin, and content scripts are subject to CORS,
so `src/background.js` fetches them in the service worker where the
`https://api.luma.com/*` host permission applies. The list is cached for five
minutes and merged into every card (and **My bookings**) like the Django
dashboard, capped at ten events per card. Expanding a row lazily calls
`/event/get` (cached for an hour) and flattens Luma's ProseMirror description to
plain text, mirroring the web app's HTMX endpoint. Luma timestamps are UTC
instants, so they go through the same browser-timezone conversion as the portal
feeds.

The overview markup, fetching and styles live in `src/lib/overview-view.js` and
`src/overview.css`, which are shared by the standalone page and the in-portal
overlay. The overlay mounts the same module into a shadow root, so its generic
class names (`.card`, `.notice`, `.button`) cannot collide with the portal's
Bootstrap styles in either direction.

### Booking from the overview

Every occupied row except a Luma event carries a **+** on each side of its
title, but only where the resource is actually free: `lib/overview.js::rowGap`
returns the free time to the edge, so a back-to-back or overlapping row removes
that button, as does a booking that already started. Clicking one opens a small
dialog whose only input is the duration: the left button fixes the new slot's
end at that row's start, the right button fixes its start at that row's end. It
opens on the free time itself — the configured hour, capped by the gap and
snapped to the resource's interval, so a 30-minute gap opens on 30 min — and a
longer value says how much is free instead of being sent. It shows the
resource, the exact times, the member it books for and the price, and
confirming creates the booking.

The portal has no plain "create booking" call, so this goes through its own
checkout, the same path the portal's booking form uses:

1. `GET /api/public/coworkers/profiles?f=1` gives the profile to book for (the
   default profile, or the first one). If that fails, the first `CoworkerId` in
   `/api/public/bookings/my` is used instead.
2. `GET /api/public/resources/published/<id>` gives the resource's
   `IntervalLimit`, which becomes the duration field's step (15 minutes when the
   request fails).
3. `POST /api/public/checkout/basket/preview` validates the slot and prices it.
4. `POST /api/public/checkout/basket/invoice` creates the booking. Both take the
   portal's basket body — `Basket: [{ Type: "booking", Booking: { ResourceId,
   FromTime, ToTime, CoworkerId, Id: 0, … } }]` with
   `agreedTermsAndConditions` and `createZeroValueInvoice` — and the
   `X-Nexudus-Client-Session` header the portal sends with every basket request.

Failures arrive as an `Errors[0].PropertyName` code (`BOOKING_CONFLICT`,
`INVALID_INTERVAL`, `NO_PAST_BOOKINGS`, `TOO_SHORT`, `INVALID_TARIFF`, …) rather
than an HTTP status, and `src/lib/overview.js::bookingError` turns the common
ones into a sentence. The preview's body has a fixed `checkout`/`preview` shape;
the invoice's does not — the portal only reads `WasSuccessful === false`,
`TransactionTotalAmount` and `Id` from it — so any 2xx that does not refuse the
booking counts as created, with the fields read defensively. A slot with a price
opens the portal's payment page after the booking is created, exactly as the
portal's own confirmation modal does. The
dialog is a native `<dialog>` inside the view's root, so it sits in the top
layer above the overlay and handles Escape and the focus trap itself; the
overlay's Escape handler checks `hasOpenModal()` so the first Escape closes the
dialog and the second the overlay.

A row that is yours (it also appears in `/api/public/bookings/my`) carries a
**×** next to the title. It opens a cancellation dialog with the portal's own
reasons — *No longer needed*, *Too expensive*, *Bad previous experience*,
*Re-booked for a different time*, and *Other* with a free-text field — and warns
when `GET /api/public/bookings/<id>/cancellationFee` says a fee applies.
Confirming sends `DELETE /api/public/bookings/<id>` with
`{ id, cancellationReason, cancellationReasonDetails }`, the same body the
portal's edit page sends. Refusals (`ALREADY_INVOICED`,
`CANNOT_CANCEL_IF_STARTED`, `BREAKS_CANCELLATION_POLICY|<minutes>`, …) are
translated and leave the dialog open with the reason still selected.

The **Resource statistics** screen uses the same booking feed, one request per
whole calendar month for the selected period (4 weeks, 3 months or 12 months,
ending today). It keeps only `id`, `resourceId`, `start` and `end` from each
record and caches those per month in `onejob:stats-cache` (the current month for
15 minutes, past months for 24 hours, no member names), so reopening is
instant. The model clips bookings to the period, splits them across local days
and hours, and attributes them only to the published resources from
`/api/public/resources/published/details`. The colour scale is booked hours per
day (`0`, `≤0.5`, `≤1.5`, `≤3`, `>3`), and the heatmap's intensity uses the
95th percentile of daily hours so one outlier does not wash out the rest.
Workshop reservations and Luma events are not included. The model lives in
`src/lib/stats.js`; the screen in `src/lib/stats-view.js` and `src/stats.css`;
the overlay shell is shared with the pinned overview. Opening the screen from a
group's **Statistics** row passes that group to the view, which filters the
resource list before aggregating, so the heatmap, charts and tiles are scoped
too.

Three scripts do the work:

- `src/content.js` (isolated world) rewrites the initial `list` URL to
  `calendar` **before the app boots**, injects the menu, caches groups and
  resources, stores pins and runs the first-run feature tour (`src/lib/tour.js`).
- `src/page.js` (page world) patches `history.pushState`/`replaceState` so
  client-side navigation also lands on the calendar, and remembers an explicit
  *List* choice from the portal's *View* dropdown. It also hides
  `navigator.geolocation` before the app boots (see above).
- `src/background.js` (service worker) proxies the Luma API for the overview,
  since Luma's CORS policy blocks direct calls from the portal origin.

A pinned link looks like
`/motionlabberlin/bookings/machines/calendar?group=…&onejob-resource=1415309496`.
The portal ignores the extra parameter, so `page.js` narrows the
`/api/public/resources/published/details` response down to that id before the
calendar renders, and makes the portal's filters no-ops while pinned (only the
calendar's `start`, `end` and `view` query keys survive).
The id is also mirrored into `sessionStorage` because the portal removes unknown
query parameters when it normalises the URL. Leaving the pinned view — a
different type, the portal's *View* dropdown, or any normal calendar/list link
(including the portal's own *Bookings* menu) — clears the marker and triggers a
full navigation, so the portal's cached, filtered resource list is reset.
Reloading a pinned view keeps it.
With a single resource the portal's Previous/Next buttons (which scroll the
resource grid sideways) have nothing to scroll, so `page.js` makes them step the
date range by the visible day count instead.

Because the redirect happens on the URL and only the resources payload is
filtered, no React internals are touched; the portal's own links, filters and
view picker keep working.

## Development

```bash
npm test                       # node --test (URL logic, menu model, overview, statistics, Luma, manifest, popup)
python3 scripts/make-icons.py  # regenerate icons
npm run build                  # dist/chrome, zip, Safari Xcode project
```

`tests/fixture.html` is a harness that mirrors the portal navigation and stubs
the extension APIs, the resources endpoint and the overview/statistics
endpoints, so the menu, the overview overlay and the statistics screen can be
inspected without signing in:

```bash
python3 -m http.server 8765    # from this folder
open http://localhost:8765/tests/fixture.html
```

Add `?tour=1` to watch the first-run tour; without it the fixture counts the
tour as already seen. The dev server cannot answer the portal route the availability
step navigates to, so open `?onejob-resource=<id>` to see the step after that
navigation: the tour resumes on the grid instead of offering the calendar.

### Troubleshooting

- **Nothing happens on another space** — the build is tied to one portal (see
  [Using it on another space](#using-it-on-another-space)). The content script
  only runs on the origin in `content_scripts.matches`.
- **Menu missing** — sign in to the portal first (the extension needs the
  session cookie to read group names), then reload. The popup's group line shows
  what is cached; *Refresh groups* forces a re-fetch.
- **Still on the list view** — the extension remembers an explicit *List* choice
  for the tab; pick *Calendar* in the portal's *View* dropdown to reset it.
- **Only one resource is shown** — a pinned resource is active. Use *Show all
  …* in the pinned strip at the top of the page, or unpin it under **One Job →
  Resources**.
- **The tour does not appear** — it runs once per install; use *Replay* in the
  popup or **Feature tour** in the One Job menu. It also waits for that menu, so
  it cannot run while the menu toggle is off or before the resource groups have
  loaded.
- **Statistics is missing from the menu** — it is the **Resource statistics** row
  in the **One Job** menu. Press **S** to open it directly, or **Alt+S** when
  single-key shortcuts are off.
- **Statistics shows no bookings** — the portal's booking feed only returns the
  months it has data for, and the screen counts bookings on published resources
  only. Try the 3-month period; if the screen says the session expired, open the
  portal once and press *Refresh*.
- **Overview says “Connect to the members portal”** — the extension has no
  portal session yet. Open the portal while signed in (the content script
  stores the token), then refresh the overview page. If it says the session
  expired, open the portal once to renew it.
- **Luma events missing** — check the popup's *Luma events in overview*
  toggle. If it is on and the overview shows a warning, Luma's public API failed
  or changed; verify `luma.source` in `config.js`.
- **Changes from the popup** apply on the next page load.
- If Nexudus changes the markup, `src/content.js` selectors
  (`nav.navbar ul.navbar-nav`, `#resourceViewDropdown`) and `config.js` are the
  only places to adjust.
