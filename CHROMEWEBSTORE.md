# Chrome Web Store Listing — Members portal, you had one job

> Last Updated: 2026-12-14

Everything below is meant to be copy-pasted into the Chrome Developer Dashboard.
Source of truth for the store presence: update it whenever the manifest, the
feature set or the data practices change (see `AGENTS.md`).

## Store Listing

**Extension Name** [REQUIRED]

```
Members portal, you had one job
```

<!-- 31 characters. Must stay identical to manifest.json "name". -->

**Short Description** [REQUIRED]

```
Adds resource filters and pinned single-resource calendars to the MotionLab.Berlin portal, so you reach the right machine fast.
```

<!-- 127 characters (limit 132). Identical to manifest.json "description";
     unchanged in 1.3.0, so the store short description stays as submitted. -->

**Detailed Description** [REQUIRED]

```
Adds resource filters and pinned single-resource calendars to the MotionLab.Berlin members portal, so you get to the right machine, lab or meeting room without digging through its menus.

FEATURES

• One Job menu — a "One Job" item next to Bookings collects the extension's features: Booking Overview, Quick Pick Resource, Caro Week View, Yannik Kiosk View, Resource statistics, keyboard help, the release notes and the feature tour, plus a small "Where is Paul?" radar Easter egg at the bottom. Its nested Resources section lists every bookable resource type and group, so you jump straight to "Machines › CNC Machining" instead of Bookings → Machines → Filters → Group → Close. Clicking a group opens its machines, and the "Show all" row at the end of that list opens the whole group's calendar. On narrow windows, where the portal replaces its top navigation with a bottom bar, the same menu opens as a sheet.

• Pin a resource — expand a group, press the pin next to a resource you book often, and it moves to a strip at the top of every portal page, visible without opening the menu. Clicking a pin opens the calendar with only that resource, so there is no horizontal scrolling through every machine of the type; while that view is open the resource heading has a Pin button and the strip also offers "Show all" for the resource's group.

• First-run tour — the first time you open the portal, a short tour pins a machine, shows its availability grid, compares a category in Caro Week View and turns it into the horizontal Yannik Kiosk View, demonstrates booking and cancellation in the overview, previews the toolbar settings, offers a button to try the live quick picker, and introduces keyboard help. Replay it from the One Job menu or the toolbar popup.

• Pinned resources overview — one card per pinned resource with its bookings and workshop reservations for the next 14 days, grouped by day. Open it from "Booking Overview" in the One Job menu, press O, or use the corner shortcut help. Each card links to that resource's calendar, and its × button unpins it.

• Show all machines — from a pinned machine's calendar, Show all returns to the original category calendar. A heading above the pins strip names the machines or category currently shown, with a single resource's image at the right.

• Book the gap — hover a booking or a workshop reservation in the overview and a small + appears before and after its title, only where the resource is actually free. The left one books the resource for a slot that ends when that booking starts, the right one for a slot that starts when it ends; set a duration in hours and minutes or edit the free start/end time, and the other value updates automatically (one-minute precision unless Nexudus sets a resource interval). The dialog shows exact times, the member it books for and the price before you confirm. A paid slot opens the portal's payment page, and a slot the portal refuses says why and offers its booking form instead.

• Cancel from the overview — your own bookings carry a small × next to the title. It asks for one of the portal's cancellation reasons, warns if the portal charges a cancellation fee, and reports a refusal (already invoiced, inside the cancellation window, already started) without leaving the page.

• My bookings — a card that collects your own bookings across every resource, each linking to its page in the portal.

• Portal calendar — a toolbar popup switch hides the portal's own calendar on booking pages: the FullCalendar grid with its header, week navigation, filters and View menu. Only hidden, never removed, so the portal's app never notices and the switch restores it. The pins strip, the availability grid and the extension's own calendar header stay.

• Resource statistics — open it from the One Job menu, or press S. It shows a daily heatmap for the last 12 months, every published resource colour-coded by booked hours per day, weekday and time-of-day charts, a booking-length distribution and summary tiles. Switch the period between 4 weeks, 3 months and 12 months; click a resource tile to open its single-resource calendar. Each group's expanded list also has a Statistics row under Show all, which opens the same screen scoped to that group.

• Caro Week View — open it from the "Caro Week View" link at the right end of the strip above a category calendar, press C for the vertical Caro layout or Y for the horizontal Yannik Kiosk layout on any page (on a calendar it scopes to what you see; elsewhere it restores the last scope you looked at), use either layout's row in the One Job menu, or use the scoped row under each group in its Resources section. Machines appear side by side by day on a shared hour axis; the layout switch (V/Y, or C for Caro) chooses the original vertical-time layout or the horizontal Yannik Kiosk View, where days and machine rows run down the page and time runs left to right, and the choice is remembered. Weekends are lightly shaded, elapsed days are hidden in the current week, and day headers have distinct shades and separators. Use the Week/Day toggle or W/D to switch between the full week and one date; `,` and `.` move by a week or a day, and T or the Today button returns to the current period. Related machines share a hue with a different shade per machine; colours are on by default and can be turned off in the toolbar popup. For resources with multiple units, each day shows its peak concurrent usage plus one spare capacity lane when allocation permits, and expands after a booking when another lane is needed. Lanes represent shared capacity, not numbered physical machines. Your own bookings are highlighted, workshop reservations are hatched and Luma events tint the day. On a pinned machine's calendar the button opens that machine, and a switch in the header changes between it, all your pinned machines, the whole category, any other category you have pins in, and your own bookings; each switch has a one-key hint. Click a free time to book it or one of your own bookings to cancel it — or press B to aim a slot with the arrow keys, +/− to resize it (Shift steps by the hour) and Enter to book it — the cursor never targets a past time, and the aimed machine's name and column light up; booking and cancelling use the same confirmation dialogs as the overview. The toolbar popup's "Caro Week View" toggle hides the button and the menu rows.

• Single-key navigation — use O/S/C/Y to open the Booking Overview, Statistics, Caro Week View or Yannik Kiosk View, and P for a quick-open palette that fuzzy-searches resources, categories and pages — the booking overview, Caro Week View, shortcut help and the portal's My bookings — and opens the pick (pinned resources first). Pin or unpin the highlighted resource from the picker without closing it: click the footer button, or press Ctrl+Enter (⌘+Enter on macOS); Tab moves to the footer button and Enter toggles it. In calendars, `,` and `.` move backward/forward; in Caro Week View, V/Y select the vertical or horizontal time layout, D/W select Day/Week, T returns to today and B arms a keyboard slot cursor (arrows aim, +/− resize, Enter books, Esc drops it); Statistics pills have one-key hints. Press H or the help button beside Statistics/Refresh to see the shortcuts available on the current screen. Single-key shortcuts can be disabled in the toolbar popup; Alt+O and Alt+S remain available.

• Resource availability — a single-resource calendar shows a 28-day availability grid under the pins: the next 28 days, each day a continuous 06:00–24:00 column. Bookings and workshop reservations appear as blocks at their exact start and end times, so blank space is free time without decoding a colour scale, and a line above the grid names the next free slot of at least half an hour. The elapsed part of today is muted, with a line at the current time. Green is your own booking, orange hatching a workshop reservation, and a thin black strip marks one of the space's Luma events without making the machine busy. On a multi-unit resource bookings take capacity lanes and a time is treated as unavailable only once every unit is booked, while a workshop reservation uses every unit and fills the column; bookings linked from another resource count as occupied. Tooltips use Caro Week View's wording, including the booker and Luma event names. Click a day column to open that week's calendar, with the week in view tinted in the grid; the toolbar popup's "Resource availability" toggle hides the grid and "Luma events in availability grid" hides the strips.

• Calendar by default — booking links open the calendar view instead of the list. Picking "List" in the portal's own View dropdown still works and is remembered for the tab. The calendar header names the resource or category in view, shows a single resource's image at the right, notes when a resource has several bookable units, and can link to a matching tool such as the MotionLab CNC feeds and speeds calculator.

• No location prompt — the portal asks for your browser location on every page load. The extension stops that prompt. It never reads or stores your location, and the toolbar popup has a toggle to bring the prompt back.

• Space events — with the toolbar popup's "Luma events in overview" toggle on, the overview also lists the space's upcoming public events, with an Event badge and the event description on expand.

• What's new — the One Job menu's What's new row opens every version's release notes in a page of their own. After an update, the next portal visit shows a small dialog with the main changes of every version since the one before.

• Where is Paul? — a small radar Easter egg at the bottom of the One Job menu (or press G). A glowing beam sweeps the workshop while Paul leads a crowd of people who are looking for him: a random 1–200 of them each time, splitting into groups and drifting back together. Two switches set the view: hide the radar and just watch the crowd, and keep them in the round scope or let them roam the whole screen. Everything is drawn in MotionLab blue.

HOW TO USE

1. Install the extension and open your members portal, signed in as usual. The first visit shows a short feature tour; replay it from the One Job menu or the toolbar popup.
2. Click "One Job" in the portal navigation and open its Resources section. Every resource type and group is listed there; click a group to open its machines.
3. Press the pin icon next to a resource you book often. It appears in the strip at the top of the page.
4. Open that pin. The availability grid under the strip shows exact busy blocks and free time for the next 28 days; click a day column to jump to that week.
5. Press O, or choose "Booking Overview" in the One Job menu, to see all pinned resources and your own bookings. Hover a booking there to book the slot just before or after it, and use the × on your own rows to cancel one.
6. Choose "Resource statistics" in the One Job menu (or press S) to see the year heatmap and every resource colour-coded by booked hours per day.
7. The toolbar icon opens the overview as a full page, lists your pins, and holds the ten toggles.

This build is for the MotionLab.Berlin members portal. Nexudus gives every space its own web address, so the extension is installed for one portal at a time and does nothing anywhere else.

PRIVACY

Nothing is sent to us. The extension has no servers, no analytics and no accounts. It reads your bookings from your own members portal using the session you are already signed in with, and keeps your pins and settings on your device. It creates or cancels a booking only when you confirm it in the overview's dialog, and that request goes to your own portal. The only other service it talks to is the space's public events calendar, for the optional event list. When the extension updates it stores the time and previous version on your device, only so the next portal visit can show what changed; that marker is cleared as soon as the visit reads it. Full details: https://tiktuk.github.io/members-portal-you-had-one-job/privacy.html

PERMISSIONS

• Read and change your data on the MotionLab.Berlin members portal and its booking API — needed to add the One Job menu and its resource browser, open the calendar view by default, show bookings in the overview, and create the booking you confirm there. The extension runs on no other site.
• Read your data on api.luma.com — needed to show the space's upcoming public events. Only public event data is read.

SUPPORT

Found a bug or have a suggestion? Open an issue at https://github.com/tiktuk/members-portal-you-had-one-job/issues or email tukodeb@gmail.com.

Version 1.3.3 — a Pin button in the heading of a single-resource calendar, and a keyboard-working pin toggle in the quick picker. No new permissions.
```

**Category** [REQUIRED]

```
Productivity
```

**Single Purpose** [REQUIRED]

```
Makes booking a shared resource on a Nexudus members portal faster by adding resource filters, a pin list, single-resource calendars and resource usage statistics.
```

**Primary Language** [REQUIRED]

```
English
```

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `src/icons/icon-128.png` (picked up from the manifest) |
| Screenshot 1 [REQUIRED] | 1280×800 | ✅ Ready | `docs/screenshots/quick-picker.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 | ✅ Ready | `docs/screenshots/calendar-availability.png` |
| Screenshot 3 [RECOMMENDED] | 1280×800 | ✅ Ready | `docs/screenshots/overview.png` |
| Screenshot 4 [RECOMMENDED] | 1280×800 | ✅ Ready | `docs/screenshots/caro-week-view.png` |
| Screenshot 5 [RECOMMENDED] | 1280×800 | ✅ Ready | `docs/screenshots/statistics.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Not created | |
| Marquee Promo Tile | 1400×560 | ⬜ Not created | |

<!-- Status options: ⬜ Not created | 🟡 Needs update | ✅ Ready -->

`docs/screenshots/popup.png` is 640×2328 and is README-only — the store rejects
it. So are `overview-book-gap.png`, `overview-events.png`,
`statistics-resources.png` and `filters-menu.png`: the store takes at most five
screenshots.

### Screenshot Notes

The five store captures are 1280×800 images from `tests/screenshots.html`,
which mirrors the portal with invented members and bookings. The README-only
popup image is captured with `tests/popup-screenshot.html`; neither harness
uses member data. Add `?picker=1` to the screenshots harness to capture quick
open. Order the store images:

1. `quick-picker.png` — the live picker with pinned resources, categories and
   portal pages visible.
2. `calendar-availability.png` — the availability grid under the pins on a pinned
   machine's calendar.
3. `overview.png` — the pinned overview with My bookings and resource cards,
   with the **+** and **×** of a hovered row.
4. `caro-week-view.png` — a two-machine category view with day columns,
   the layout switch, machine colours and shared capacity lanes.
5. `statistics.png` — the statistics header, summary tiles, year heatmap and
   weekday/time-of-day charts.

Regenerate with `python3 -m http.server 8765` and the capture steps in
`tests/screenshots.html` if the UI changes; outdated screenshots are a
rejection reason.

## Permissions Justification

<!-- One justification field for the whole manifest, capped at 1,000 characters,
     and it renders plain text: a markdown table pastes as pipes, a fenced block
     as backticks. Paste the block below verbatim. -->

**Permissions justification** — 979 of 1,000 characters

```
storage: keeps pins, popup toggles and view preferences (including machine colours, shortcuts and the week-grid layout), a cached resource list, the portal session and cached statistics booking times on the device. Local only; nothing synced or sent.
https://motionlabberlin.spaces.nexudus.com/*: reads the resource list, public resource images and booking JSON for the portal the member is signed in to, to build the One Job resource browser, calendar header, overview cards and statistics, and to create or cancel the booking the member confirms in the overview or Caro Week View. JSON and images only, no HTML.
https://api.luma.com/*: reads the space's public upcoming events for the overview. No account, no user data, no writes.
content script on members.motionlab.berlin: the only site the extension runs on.
web_accessible_resources https://members.motionlab.berlin/*: the page script, overview page, release-notes page and overlay stylesheets load into that portal page.
```

<!-- Keep every permission to its own sentence when editing — the reviewer
     checks them against the manifest one by one — but stay under 1,000. -->

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** Yes — it handles the member's portal
session, the booking records shown in the overview and the booking times
aggregated for the statistics screen. Nothing leaves the device except requests
to the member's own portal and the space's public event calendar.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | Yes | No | Names of coworkers already visible on the portal's own calendar are shown on bookings in the overview and Caro Week View. Fetched from the member's portal, displayed, not stored; the statistics cache stores no names. | No |
| Health info | No | No | — | No |
| Financial info | No | No | The overview shows the price the portal quotes for a booking and then opens the portal's own payment page; no card, bank or invoice data is read or stored. | No |
| Authentication info | Yes | To the member's own portal only | The portal session token is kept on the device so the overview page can read the member's bookings without reopening the portal. It is sent only in requests to the member's own Nexudus space, and never to the developer or any other party. | No |
| Personal communications | No | No | — | No |
| Location | No | No | The extension never reads the location. It suppresses the portal's own location prompt; the toggle in the popup restores it. | No |
| Web history | No | No | No history API is used. The extension runs on one portal and reads nothing else. | No |
| User activity | Yes | To the member's own portal only | The member's own bookings are read to fill the My bookings card, and booking times for published resources are read to build the statistics screen. Those times are cached locally (resource id, start and end; no member names). A booking is created only when the member confirms one in the overview. Not transmitted anywhere else. | No |
| Website content | Yes | No | The portal's own navigation labels and URL are read to build the One Job menu's resource browser and keep the calendar view. Public resource metadata (type, group, name, bookable capacity and image metadata) is cached on the device so the menu, calendar header and availability grid open instantly. | No |

### Data Use Certification

- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]

```
https://tiktuk.github.io/members-portal-you-had-one-job/privacy.html
```

<!-- Source: docs/privacy.md. Served by GitHub Pages from main /docs; verified
     live on 2026-11-06. The page is Jekyll-rendered, so the URL ends in
     .html even though the source is .md. -->

## Distribution

**Visibility**: Unlisted
**Regions**: All regions

<!-- Unlisted: anyone with the link can install, but it does not appear in search.
     The extension only does something on a Nexudus members portal, so a public
     listing would mostly collect installs from people who cannot use it.
     Private (trusted testers only) is the alternative if the space wants to
     control exactly who installs it. -->

## Developer Info

**Publisher Name** [REQUIRED]

```
Tuk Bredsdorff
```

**Contact Email** [REQUIRED]

```
tukodeb@gmail.com
```

**Support URL / Email** [RECOMMENDED]

```
https://github.com/tiktuk/members-portal-you-had-one-job/issues
```

**Homepage URL** [RECOMMENDED]

```
https://github.com/tiktuk/members-portal-you-had-one-job
```

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.3.3 | 2026-12-17 | A Pin button in the heading of a single-resource calendar, and the quick picker's Pin/Unpin toggle now works from the keyboard (Tab + Enter, or Ctrl/⌘+Enter). No new permissions. | Draft |
| 1.3.2 | 2026-12-16 | A "Buy me a coffee" row at the bottom of the One Job menu, linking to buymeacoffee.com/tiktuk in a new tab. No new permissions. | Draft |
| 1.3.1 | 2026-12-15 | The first-run tour also walks through Yannik Kiosk View. No new permissions. | Draft |
| 1.3.0 | 2026-12-14 | Portal calendar switch, release notes inside the extension, CNC feeds and speeds link in calendar headers, the One Job menu rename, Yannik Kiosk View in the first-run tour, and the "Where is Paul?" radar Easter egg in MotionLab blue. No new permissions. | Draft |
| 1.2.0 | 2026-11-26 | Category-based Caro Week View with Day/Week navigation, capacity lanes, booking and cancellation; quick open and keyboard feature help; expanded tour with a live picker preview. No new permissions. | Not submitted (superseded by 1.3.0) |
| 1.1.1 | 2026-11-17 | Versioned patch after 1.1.0: the descriptions no longer promise a number of clicks and the release zip carries the version in its name. No new permissions. | Not submitted (superseded by 1.2.0) |
| 1.1.0 | 2026-11-17 | Book the gap beside a booking and cancel your own bookings from the overview, resource statistics, the pins strip, the 4 × 28 calendar heatmap, a feature tour, a Resources menu rename and a Booking Overview nav item. No new permissions. | Not submitted (GitHub release only) |
| 1.0.2 | 2026-11-06 | First store submission. Narrow permissions: `storage` plus the one portal and the space's events API; the "add another portal" field is gone. | Published |
| 1.0.1 | 2026-11-06 | GitHub release only. Expand chevron on workshop and event rows no longer wraps onto its own line. | Not submitted |
| 1.0.0 | 2026-11-05 | First release, GitHub only (unpacked installs). | Not submitted |

<!-- Status options: Draft | Submitted | In Review | Published | Rejected -->

## Review Notes

<!-- Not published. For the reviewer-facing "Notes for reviewers" field, see
     the box at the end of this section. -->

### Notes for Reviewers

Paste this into the dashboard's *Notes for certification* field:

<!-- The repo is public, so the test account's email and password are typed into
     the dashboard field and never written here. Keep them in
     CHROMEWEBSTORE.local.md (gitignored) if they need to live somewhere on disk. -->

```
This extension only does anything on the MotionLab.Berlin members portal
(members.motionlab.berlin), which needs a signed-in member account. Test
credentials are at the end of this field.

After signing in, open https://members.motionlab.berlin/motionlabberlin/bookings/machines/calendar

The first visit starts a short feature tour (Skip or Escape closes it; the
toolbar popup's Replay button starts it again). It points at the same things
listed below.

This version adds two read-only features and a switch, none of which write to
the portal:

- Release notes: the One Job menu's "What's new" row opens a page listing
every version. A fresh install shows no after-update dialog, so it does not
appear for you.
- Portal calendar: the toolbar popup's "Portal calendar" switch hides the
portal's own FullCalendar on booking pages. Toggle it off and on again to
restore it.
- Where is Paul? (bottom of the One Job menu, or press G): a radar animation
with two switches, Scope and Circle/Full. It reads nothing.

1. Click "One Job" in the top navigation (or the One Job button in the bottom
   bar on a narrow window) and open Resources. The submenu lists every resource
   type and group.
2. Press the pin icon next to any resource. It appears in the strip at the top
   of the page, below the navigation.
3. Click the pinned resource in that strip: the calendar shows only that
   resource, and the strip ends with "Show all" for its group. Under the strip
   an availability grid shows exact busy blocks and free time for the next
   28 days; click a day column to jump to that week.
4. Open Caro Week View from the strip, the One Job menu, or a group's Resources
   submenu. It compares
   the category's machines by day; use the layout switch for the vertical or
   horizontal time layout, switch between Day and Week, click free time
   to book, or click one of your own bookings to cancel. Press B to aim a
   keyboard booking slot. Confirming a booking or cancellation changes the
   test account, so do not confirm unless you intend to.
5. Press O to open the pinned resources overview. It
   shows the My bookings card and one card per pinned resource. The toolbar
   popup's "Overview" link opens the same page in a new tab.
6. In that overview, hover a booking or a workshop reservation: a small + appears
   before and after its title. Clicking one opens a dialog where you can edit
   duration or the free start/end time; it shows the exact times, the member it
   books for and the price.
   Confirming creates a real booking on the portal, so only confirm one if you
   want it in the test account. The × on your own rows cancels a real booking,
   with one of the portal's cancellation reasons.
7. Choose "Resource statistics" in the One Job menu (or press S). It loads
   the last 12 months from the portal's booking feed and
   shows the heatmap, the charts and every published resource colour-coded by
   booked hours per day. The 4 weeks / 3 months / 12 months buttons change the
   period; a resource tile opens that resource's calendar. Expand a group and
   choose "Statistics" under "Show all" to see the same screen scoped to that group.
8. Press P for quick open or H for keyboard help and the feature guide. The
   toolbar popup has ten toggles: calendar as default view, the portal
   calendar, bookings availability, Luma events in the availability grid, Caro
   Week View, the machine colours in Caro Week View, Luma events in overview,
   the One Job menu, single-key shortcuts and the location prompt block.

The extension runs on this portal only: the manifest names it in
content_scripts.matches and asks for host access to just that site and to the
space's own booking API subdomain.
```

### Known Issues / Limitations

- **`chrome.storage.local`, never `.sync`.** Nothing is uploaded to Google, so
  the disclosure says "on the device". The update marker the background worker
  writes (`onejob:notes-request`, `onejob:notes-from`) holds a timestamp and a
  version number, is cleared by the next portal visit, and is listed in
  `docs/privacy.md`.
- **Needs a signed-in account.** A reviewer who is not given credentials sees
  the portal's login page and nothing else. Without a test account in the
  dashboard's notes field, expect a "does not appear to function" rejection.
- **One portal per build.** 1.0.2 dropped the popup's "add another portal"
  field so the manifest could stop asking for `scripting`, an optional
  `https://*/*` and a wildcard `https://*.spaces.nexudus.com/*`. A reviewer who
  tries the extension on another Nexudus space will see it do nothing, by
  design; the listing says so. The feature is preserved on the `runtime-portals`
  branch.
- **Luma events are tied to one calendar.** `config.luma.source` is
  MotionLab.Berlin's public Luma calendar, so the overview hides its *Show
  events* checkbox on any other origin.
- **Statistics covers published resources only.** The portal's booking feed also
  returns bookings for resources that are not in the published resource list
  (for example internal or retired resources); the statistics screen ignores
  those, because it only shows resources a member can book. Workshop
  reservations and Luma events are not included either.
- **"Nexudus" in the description.** The name avoids the trademark, and the
  description uses the platform name only to say what the extension works with.
  Do not put it in the extension name.
- **The overview can create and cancel bookings.** Those are the extension's
  only write actions: confirming the booking-time dialog creates a real booking on
  the portal (through the portal's own checkout, with the member's own session),
  and the × on your own rows cancels one with the portal's own reasons. There
  is no undo inside the extension — rebook, or use the portal. Everything else
  stays read-only.
### Rejection History

| Date | Reason | Fix Applied | Resubmitted |
|------|--------|-------------|-------------|
| | | | |

## Pre-Submission Checklist

- [x] `manifest_version: 3`
- [x] Version bumped to 1.3.3 and `package.json`, `src/manifest.json` and
      `CHANGELOG.md` agree (`npm test`)
- [x] Manifest name and description match this document, description ≤ 132 chars
- [x] ZIP is built from `src/` only — no `.git/`, `node_modules/`, tests,
      screenshots, README, CHANGELOG or this file (41 files, ~198 KB)
- [x] No remote code, no `eval`, no obfuscation; every file is in the package
- [x] Every permission and host permission justified above
- [x] Privacy policy published and the URL loads
- [ ] Reviewer test account appended to the dashboard's notes field (never
      written in this file — the repo is public)
- [ ] Screenshots 1–5 uploaded in the order listed
- [ ] Data use disclosure in the dashboard matches the table above
- [ ] ZIP uploaded from the `v1.3.3` GitHub release (not a local `dist/` build)

<!-- Release asset: pending the v1.3.3 tag and GitHub release; upload that release zip
     to the Web Store, not a local dist build. -->
<!-- 1.3.3 adds a Pin button in the single-resource calendar heading and keyboard
     support for the quick picker's pin toggle: screenshots, the privacy table and
     the data use disclosure are unchanged from 1.3.1. -->
<!-- Screenshots 1, 2 and 4 were re-captured on 2026-12-14 (1280×800, from
     tests/screenshots.html) because they still showed the old "Resources" /
     "Booking Overview" navigation; 2 also shows the new CNC feeds and speeds
     link. Screenshots 3 and 5 show overlays 1.3.0 did not change. -->
