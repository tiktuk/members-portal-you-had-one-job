# Changelog

All notable changes to this extension are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
The version lives in `package.json` and `src/manifest.json` and must match the
newest release below; `tests/manifest.test.mjs` fails when they drift.

## [Unreleased]

## [1.3.3] - 2026-12-17

**Summary**

- A **Pin** button in the heading of a single-resource calendar, so you can pin or unpin the machine you are looking at in place.
- The quick picker's pin toggle now works from the keyboard: **Tab** to the Pin/Unpin button and **Enter**, or **Ctrl+Enter** (**⌘+Enter** on macOS) on the highlighted resource.

### Fixed

- The quick picker's footer said "Tab to unpin", but Tab moved focus to the
  dialog itself where Enter did nothing. Tab now cycles between the search
  field and the footer Pin/Unpin button, Enter on the button toggles the pin,
  and Ctrl+Enter (⌘+Enter on macOS) pins or unpins the highlighted resource
  without leaving the search field.

### Added

- A **Pin** button in the resource heading of a single-resource calendar, so
  the machine you are looking at can be pinned or unpinned in place instead of
  from the Resources menu, the quick picker or with `k`. The button shows
  *Pinned* while the resource is pinned and unpins on a second click.

## [1.3.2] - 2026-12-16

**Summary**

- A **Buy me a coffee** row at the bottom of the One Job menu links to the developer's page, if you'd like to say thanks.

### Added

- A **Buy me a coffee** row at the bottom of the One Job menu, linking to
  <https://buymeacoffee.com/tiktuk> in a new tab. The label and link live in
  `config.nav.supportLabel` / `config.nav.supportUrl`.

### Developer

- A printable flyer for the store listing (`npm run flyer`): a headline, the
  short feature list and a store QR code, six to an A4 sheet, rendered from
  `scripts/flyer.template.html` by `scripts/make-flyer.mjs` into
  `docs/flyer/flyer.html` and `.pdf`. The copy lives in a marked block in
  `docs/flyer.md` and the QR is generated from its listing URL on every run.
  The README's flyer section moved to that page. Not part of the extension.

## [1.3.1] - 2026-12-15

**Summary**

- The first-run tour now walks through **Yannik Kiosk View** as well: after Caro Week View it flips the same week grid on its side so time runs left to right.

### Changed

- The first-run feature tour covers **Yannik Kiosk View**: after Caro Week
  View it points at the layout switch, flips the open view to Yannik with its
  primary button, and shows the horizontal week grid; Back returns to Caro.
  The tour is versioned, so members who have seen it before see it once more.
  The radar is deliberately left out of the tour.
- The week-view shortcuts come from `config.weekGrid`, so the tour, the
  keyboard help and the key handler quote the same letters.

## [1.3.0] - 2026-12-14

**Summary**

- The portal menu is now **One Job**: Booking Overview, quick pick, Caro Week View, Yannik Kiosk View, statistics, keyboard help and the feature tour in one place, with the resource browser inside it.
- The pinned-resource heatmap grew into a true availability grid: exact busy blocks over the next four weeks, free time at a glance and the next free slot named.
- Release notes inside the extension: the main changes pop up after an update, and the One Job menu links to the full notes.
- Calendar headers now name and picture the machine or category you are looking at.
- CNC machining calendar headers link directly to the MotionLab feeds and speeds calculator.
- Caro Week View now transposes into the horizontal **Yannik Kiosk View**: days and machines run down the page while time runs left to right, with the same booking tools; **C** and **Y** open the vertical or horizontal layout directly.
- A **Portal calendar** switch in the toolbar popup hides the portal's own calendar on booking pages, leaving only the pins strip, the availability grid and the extension's own header.
- **Where is Paul?**, hidden at the bottom of the One Job menu (or press **G**): a radar with a random crowd of up to 200 people looking for him. Switch the radar off, or let them roam the whole screen.

### Added

- **Where is Paul?**, an Easter egg at the bottom of the One Job menu. A
  full-screen radar console sweeps a glowing beam over the workshop while Paul
  leads a flock of dots around it: each one follows whoever is nearest ahead
  instead of Paul himself, so the crowd spreads out and keeps splitting into
  smaller groups and merging again, and now and then somebody loses heart and
  drops back before picking the trail up. Every blip lights up under the beam
  and fades away again until the next pass, all in the same colour; Paul's is
  a little larger, because he is very tall. The legend sits under the title and
  claims a random 1–200 people are looking for him each time it opens, with one
  dot per person; past 80 they are thinned, each remaining blip standing for a
  handful and drawn a little larger. **G** opens it from anywhere on the
  portal. Two switches set the view independently: **Scope** shows or hides
  the radar rings and beam, and **Circle / Full** keeps the boids inside the
  round area or lets them roam the whole overlay — so you can watch them loose
  with no radar at all. In Full the crowd moves in a rectangle that matches the
  screen (never an ellipse), and the rings stay circles, the largest one
  sized to circumscribe the screen so its beam lights every edge and corner.
  The console is drawn in MotionLab blue (`#2684C4`) rather than the portal's orange.
  The scope pauses in a background tab and starts on a still frame, with a
  notice, when the system asks for reduced motion.
- **Yannik Kiosk View**, a horizontal layout for the category week grid. The
  header's layout switch (or `v`/`y`) transposes the same model: days and
  resource lanes run downwards while time runs left to right. The choice is
  remembered in the week-view settings, and click/keyboard booking, capacity
  lanes, machine colours, workshop reservations, Luma bands, day/week
  navigation and the current-time line work in both orientations because both
  renderers share the same model, slot logic, cell builder and dialogs. **C**
  and the Caro menu row open or select the vertical layout; **Y** and the
  Yannik Kiosk menu row open or select the horizontal one, switching an
  already-open week view in place.
- The toolbar popup gains a **Portal calendar** switch that hides the portal's
  own calendar on booking pages: the FullCalendar grid along with its header,
  the week navigation, the type title, the book from/until and filter toolbar
  and the View menu — everything in the content area except the pins strip,
  the availability grid and the extension's own calendar header. Everything is
  only hidden, never removed, so the portal's React app never notices and
  turning the switch back on restores it.
- The single-resource calendar header notes when a resource has several
  bookable units (for example, `3 bookable units`).
- The single-resource calendar header shows the resource's image at the right.
- Calendar headers can show scoped external tools as useful links, configured
  in `config.usefulLinks` by resource type, category and optionally resource
  id. The first one links CNC Machining and its machines to the MotionLab CNC
  Feeds & Speeds Calculator.
- Release notes inside the extension. A **What's new** row in the One Job
  menu's support section (and a quick-open entry) opens the full notes — a
  standalone page with every version, its summary and the detailed sections —
  and the toolbar popup shows the running version next to a Release notes row
  of its own. After an update, the next portal visit opens a small dialog with
  the summary bullets of every version since the one before, once; the
  background worker records the update (`chrome.runtime.onInstalled`), and
  dismissing or updating again is the end of it. The notes are generated from
  `CHANGELOG.md` into `src/lib/release-notes.js` (`npm run notes`), including
  the new per-release `**Summary**` bullets written for members;
  `tests/release-notes.test.mjs` fails when the file drifts.

### Changed

- The week view overlay is top-aligned, so the shorter horizontal Yannik Kiosk
  layout no longer floats in the middle of a large screen.
- Overlays and dialogs dim the portal much more while they are open (72–75%
  black instead of 42–45%), so the week grid, overview, statistics, quick pick,
  menu sheet, keyboard help and booking dialogs stand out from the page behind.
- The portal navigation's **Resources** menu is now **One Job**, a feature menu
  with Booking Overview, Quick Pick Resource, Caro Week View, Resource
  statistics, keyboard help and a Feature tour replay up front; the resource
  type and group browser is its nested **Resources** section. Menu rows show
  single-key shortcut hints and support arrow-key navigation.
- The pinned-resource bookings heatmap is now an availability grid: bookings
  and workshop reservations are drawn as continuous blocks at their exact
  start and end times over the next 28 days, blank space reads as
  free time, overlapping blocks sit side by side, and a summary line names the
  next free slot of at least half an hour (including one open now). The
  elapsed part of today is muted with a line at the current time. On a
  multi-unit resource, overlapping bookings take capacity lanes and a time is
  treated as unavailable only once every unit is booked. The visible axis is
  06:00–24:00, tooltips use Caro Week View's wording, including the
  booker and Luma event names, and the calendar week in view is tinted across
  the grid. The grid window no
  longer includes last week. The popup and keyboard guide call the feature
  *Resource availability* / *Luma events in availability grid*.

### Fixed

- A workshop or resource event now consumes every unit of a multi-unit
  resource, so its hatched block fills the capacity lanes in Caro Week View
  and the availability grid instead of looking like one booking.
- Workshop blocks actually reach the `event: true` merge everywhere: the
  bookings feed only carries those records when asked with
  `includeEventBlocks=true`, so a reservation the events endpoint does not echo
  still showed on the portal's calendar but never in Caro Week View, the
  overview or the pinned-resource day grid. A block the portal draws as a
  plain "Event" (its feed copy only repeats the machine's name) is labelled
  the same way, and the events feed's workshop name wins over the machine copy
  of the same span instead of drawing twice on a linked column.

## [1.2.0] - 2026-11-26

**Summary**

- Caro Week View compares every machine of a category side by side for the week; click a free slot to book it, or one of your own bookings to cancel it.
- Book without the mouse: `b` arms a slot cursor you steer with the arrow keys.
- Press `p` to jump to any machine, category, the booking overview or the help.
- Single-key shortcuts throughout — `h` lists the active ones.

### Fixed

- Caro Week View now draws workshop events that only arrive as `event: true`
  records in the bookings feed — the events endpoint does not echo every
  reservation, so a workshop block could show on the portal's calendar but not
  in the view. Both feeds are merged, deduped by resource and time.
- Caro Week View now also draws events on linked resources: an event on a lab
  (the portal shows a plain "Event" block) blocks its machines even though the
  events feed names only the lab's resource id. `LinkedResourceIds` from
  `/api/spaces/resources` are followed in both directions and the copies carry
  the linked outline.
- Unpinning the current resource with `k`, from the Resources menu, or from the
  pins strip keeps its single-resource calendar open.

### Added

- Regular resource calendars now have a header naming the active resource or
  category.
- The quick-open picker can pin or unpin its selected resource from a footer
  action without closing the picker.
- Keyboard help always lists `k` to toggle the current resource's pin, noting
  it only works on a single-resource calendar.
- Book a slot without the mouse: `b` opens Caro Week View with an aimed slot
  cursor — up/down arrows move it in 15-minute steps, left/right moves between
  machines and wraps across days, `+` and `-` grow and shrink the aimed length
  up to the free gap, Enter books it through the usual dialog and Escape puts
  the cursor away. The cursor never targets a time that has already passed:
  today it starts at the next 15-minute boundary and cannot move earlier, and
  wholly past days refuse to arm. The aimed machine's name and column light up
  and a live bar above the grid reads out the target (`Aiming Prusa - XL · Fri
  17:45–18:30`). `b` re-arms it while the view is open; away from a calendar
  `b` first asks which resource or category in the quick-open palette. `t`
  jumps the view back to the current day or week from anywhere in it.
- `c` opens Caro Week View from any portal page, not just a bookings
  calendar: on a calendar it still scopes to what is on screen, elsewhere it
  restores the scope the view last showed, or falls back to your first pinned
  resource or the first menu category.
- Press `p` for a quick-open chooser (fuzzy search, pinned resources first)
  that jumps straight to a resource's calendar, a whole category ("All 3D
  printing" or "All machines"), the booking overview or the portal's My
  bookings page. While Caro Week View is open, the chooser instead switches
  the view to the picked resource or category without leaving it.
- Shortcut help now includes a short guide to the extension's other features.
- Put shortcut help beside Statistics in the portal strip and beside Refresh
  in the overview, Statistics, and Caro Week View headers; strengthen keycap
  contrast in the portal's dark theme.
- Keep the shortcut help button visible within extension overlays, and
  route `,` / `.` to Caro Week View while it is open instead of the calendar
  behind it.
- Single-key shortcuts: open Booking Overview / Statistics / Caro Week View
  with `o` / `s` / `c`, and use `,` / `.` for calendar navigation. Caro Week
  View and Statistics pills also have one-key controls; `h` or the help button
  lists the active keys. The toolbar popup can turn these character shortcuts
  off; Alt+O and Alt+S continue to work.
- The booking dialog shows start and end times alongside duration. Editing the
  free endpoint recalculates duration, and editing duration recalculates that
  endpoint; the selected slot or adjacent booking edge stays fixed.
- Category week view: every machine of a category side by side for the week.
  Seven days run across and each day holds one narrow column per resource on a
  shared hour axis, so you can compare machines at the same hour. A "Week view"
  link sits at the right end of the pins strip on category calendars (next to
  Statistics, and Show all while a pin is open), and each
  group in the Resources menu has a "Week view" row under Statistics. Your own
  bookings are green, workshop reservations are hatched and Luma events tint the
  day. Click a free time to book it (the same dialog as the overview, capped to
  the free gap) or one of your own bookings to cancel it. The toolbar popup's
  "Category week view" toggle hides both entry points. On a pinned
  single-resource calendar the button shows just that machine, one wide column
  per day, and overlapping bookings (a tentative one next to a firm one) sit
  side by side instead of hiding each other.
- The week view's tooltips name the member behind each booking, and the name is
  printed inside the block after the booking's start time, vertically from the top in narrow columns and horizontally when a
  day has one or two columns.
- The week view draws several bookings of one member on the same machine in
  the same slot once, with a "×2" after the name, like the portal's own calendar
  does. The feed holds one record per booking, and a machine that allows
  multiple bookings can hold the same member's booking twice.
- In the week view a booking that the portal links to several machines (for
  example the Prusa MK4 enclosure variants) is drawn on each of them, and the
  copies on the linked machines are lighter with a dashed outline; the tooltip
  says it was booked on a connected machine.
- The week view's machine-name header grows to fit the longest name (up to
  14rem), so similarly named machines ("Prusa - MK4 Enclosure 1" / "… 2") no
  longer end up with the same truncated label; a resource listed twice by the
  portal is shown once.
- The week view has a switch in its header between the pinned machine it was
  opened from, all your pinned machines of that type, the whole category and
  one button per other category you have pins in (viewing a laser with a CNC
  pinned adds "CNC Machining"), and "My bookings" (every machine you have a booking on in the visible week, in any
  category).
- The quick-open chooser (`p`) also lists Caro Week View — opened with the
  same scope rules as `c` — and Help, which opens the keyboard-shortcuts and
  feature-guide dialog (the view's own help while an overlay is open).
- Holding Shift while resizing Caro Week View's armed slot cursor makes
  `+`/`-` step the aimed length by an hour instead of the snap step; the
  physical keys are resolved through the keyboard layout map, so Shift+`+`
  also registers on ISO layouts where it types `*`, `±` or `?`.
- The first-run feature tour now walks through Caro Week View's category
  comparison, Day/Week switching and booking cursor, plus quick open (`p`),
  keyboard help (`h`), Luma events and the updated booking dialog. Existing
  users see the expanded tour once; *Replay* still starts it from the toolbar
  popup.
- The quick-open tour step now opens the live picker for a hands-on preview;
  Escape closes it and returns to the same tour step.

### Changed

- The toolbar popup's Replay note now previews the expanded tour through Caro
  Week View, booking tools, quick open and keyboard help.
- The tour card scrolls within short viewports, keeping longer feature steps
  and their controls reachable.
- The shortcut-help list no longer repeats Alt+O and Alt+S as separate rows —
  the note above the list already says the modifier shortcuts work alongside
  the single keys.
- Renamed the category week view to “Caro Week View” throughout the interface and
  store and privacy copy.
- The week-view popup fits its calendar content, sits slightly higher, and
  remains bounded on short screens.
- The original calendar page labels the type/category shown after using
  *Show all*, rather than leaving the scope implicit in the first resource.
- The in-portal overview, statistics and week-view panels use much smaller
  viewport insets and expand to the available screen space.
- The category week view can switch between a full week and a single-day view;
  day navigation moves one date at a time.
- Booking durations can be entered as hours and minutes. Durations use
  one-minute precision unless Nexudus provides a resource `IntervalLimit`.
- The booking and cancel dialogs moved out of the overview into
  `lib/booking-dialog.js` so the overview and the week view share them. No
  change in behaviour.
- The week view shows each resource's peak concurrent usage per day plus one
  spare lane for new bookings, up to its Nexudus `Allocation`. The lane count
  grows after a booking when capacity permits, while lanes remain shared
  capacity rather than numbered physical units. The dashed booking preview is
  confined to the free lane under the pointer.
- The category week view uses Nexudus resource `Allocation` to show concurrent
  capacity lanes. Remaining lanes stay bookable even while another unit is
  reserved; the portal feed does not identify the numbered physical machine.
- The week view lightly distinguishes weekends, hides elapsed days in the
  current week, and gives each day header its own shade and divider. Related
  machines share a hue with a different shade per machine; machine colours are
  on by default and can be turned off in the toolbar popup.

### Fixed

- The resource chooser no longer stays painted behind the page after Escape:
  its `display: grid` had overridden the browser's `dialog:not([open])` rule,
  so a closed palette kept rendering in normal flow under the navbar and grid.
- The resource chooser stays on top and closable even when the portal breaks
  dialog modality: `showModal()` now falls back to the picker's own
  full-screen backdrop and layer, and Escape closes the chooser and shortcut
  help explicitly instead of relying on the dialog's native close.

## [1.1.1] - 2026-11-17

**Summary**

- Store copy and release downloads tidied up; nothing changes in daily use.

### Changed

- The store description no longer promises "one click": the manifest's
  description now says "so you reach the right machine fast", and the detailed
  description opens without a click count. How many clicks a booking takes
  depends on how you count.
- The release zip is named with its version, `members-portal-you-had-one-job-<version>.zip`,
  in `scripts/build.sh` and on the GitHub release, so downloads from different
  releases no longer look alike.

## [1.1.0] - 2026-11-17

**Summary**

- Book the free gap right before or after a booking in one click, and cancel your own bookings from the overview.
- Resource statistics: heatmaps and charts for every machine over up to a year.
- Pins sit in a strip at the top of every page, and a heatmap shows a pinned machine's next four weeks.
- A short tour introduces the features on your first visit.

### Added

- Hovering a booking or a workshop reservation in the overview shows a small
  **+** before and after its title, and only where the resource is actually
  free: nothing on a side where another booking starts exactly when this one
  ends (or overlaps it), and nothing before a booking that already started. The
  left one books the resource for a slot that ends when that row starts, the
  right one for a slot that starts when it ends, so a 30-minute gap next to your
  own session is one click instead of a trip through the portal's booking form.
  The dialog asks only for the duration (30 min / 1 h / 2 h, or any multiple of
  the resource's own booking interval), opens on the free time itself — an hour,
  or 30 min when that is all the gap holds — and hides the lengths that do not
  fit. It shows the exact times, the member it books for and the price the
  portal quotes; confirming creates the booking
  through the portal's own checkout, and a paid slot opens the portal's payment
  page as the portal itself does. A refused slot says why — already booked,
  outside the opening hours, not on the right plan — with a link to the
  portal's prefilled booking form.
- Your own bookings in the overview can be cancelled from the row itself: a
  small **×** next to the title asks for the portal's cancellation reason (with
  the free-text field its *Other* option needs), warns when the portal quotes a
  cancellation fee, and reports a refusal — already invoiced, inside the
  cancellation window, already started — without leaving the page. Only rows
  that are yours carry it.
- A **Resource statistics** screen at the bottom of the Resources menu (and
  **Alt+S**): a 12-month daily heatmap, every published resource colour-coded
  by booked hours per day, weekday and time-of-day charts, a booking-length
  distribution and summary tiles. Periods switch between 4 weeks, 3 months and
  12 months; resource tiles link to the single-resource calendar.
- The statistics screen caches compact booking times per month in
  `chrome.storage.local` (`onejob:stats-cache`; the current month for 15
  minutes, past months for 24 hours, no member names), so reopening it does not
  refetch the year.
- Each group's expanded list has a **Statistics** row under *Show all* that opens
  the statistics screen scoped to that group: its heatmap, charts, totals and
  resource tiles only cover the group's resources.
- A 4 × 28 heatmap at the top of a single-resource calendar, under the pins:
  28 days from last week to the week in two weeks, with morning, afternoon,
  evening and night rows. Each square is coloured by how much of that six-hour
  block is booked; clicking one opens that day's week in the calendar. Workshop
  reservations count as occupied and get an orange bar, the member's own
  bookings a green one, and a dot marks a Luma event (when *Luma events in
  heatmap* is on). Bookings linked to the resource from another resource's
  booking count too and are marked "(linked)". The tooltip gives the times and
  names. The popup's *Bookings heatmap* toggle hides the heatmap and *Luma
  events in heatmap* hides the dots.
- Pins sit in a strip at the top of every portal page, below the navigation, so
  a pinned resource is one click away without opening the menu. Each chip links
  to that resource's calendar and carries its own unpin button.
- A one-time feature tour on the first portal visit. It starts by asking for a
  pin — the step's *Next* stays disabled until one is made — and then follows
  that machine to its calendar to show the 4 × 28 heatmap, with the dot, the
  green bar and the orange bar explained once the grid is on screen. From there
  it points at the Booking Overview nav item before opening the screen it
  leads to — and at the menu's *Resource statistics* row before that one — so
  an overlay never takes over the window unannounced, previews the six toolbar
  settings with their
  current state and finishes on the Resource statistics screen, closing it
  again so the tour ends back on the machine's calendar. The page change
  is bridged by a `sessionStorage` marker, so the tour continues on the calendar,
  and quitting early leaves the member on that page. From the overview it rings
  a real **+** gap button where one of the member's pins has a free slot —
  falling back to a booking row when nothing is free — to show the one-click
  booking it makes. Escape, *Skip* or a click outside ends it, and skipping
  closes the screen it opened. *Replay* in the toolbar popup starts it again;
  with a pin already in place that step points at the existing chip instead of
  asking for another pin.

### Fixed

- The tour's last step no longer throws `Cannot read properties of undefined
  (reading 'ctrl')`, which stopped the tour from starting at all. The step asked
  for the shortcut label without the shortcut, so it now names the overview
  shortcut it was meant to mention.
- The pins strip no longer breaks the personal pages. Their `<main>` is a flex
  row (a 200px activity menu next to the content), so the strip became a column
  of its own; it now sits just above `<main>` wherever that is a flex or grid
  container.
- The heatmap's green *your booking* bar was invisible on days that are already
  past. The square's `is-past` opacity covered the bar too, so a booking made
  yesterday looked like it had never been marked. Only an empty past square is
  dimmed now; one with a booking, a reservation or a Luma event keeps its full
  colour and its bars.
- A booking of your own that has already finished never got the green bar at
  all. The marker came from `/api/public/bookings/my`, which only lists *active*
  bookings, so the bar could only ever appear from today onwards. The heatmap
  now also recognises your rows in the calendar feed it already fetches, by the
  member the feed names and by booking id (which covers a booking of yours that
  is linked to the pinned resource), so yesterday's booking is marked too.

### Changed

- The 4 × 28 heatmap is quieter about its frame: no ring on today, none on the
  weekend columns, and no hairline between the four weeks. Those edges competed
  with the level colour, which is the point of the grid. Empty weekend squares
  now fade back into the card instead, the way Apple Calendar keeps its weekend
  columns quiet, so the weekend still reads without a line; the bold weekday
  and date labels keep marking today and the weekend.
- Clicking a group name in the Resources menu opens that group's machines
  instead of jumping to its calendar; the whole row is the toggle now, and the
  arrow is only its affordance. The group's own calendar is a *Show all* row at
  the end of the expanded list. Clicking names was what people did instead of
  finding the small chevron, and it took them away from the list.
- Pin icons are visible in the Resources menu without hovering a row. On
  hover-only they were the one affordance nobody found; the hover background now
  carries the emphasis instead.
- The injected menu is called **Resources** instead of **Filters**. The label
  still comes from `config.nav.label`, and the popup rows and the overview's
  empty state now read it from there too instead of repeating it in prose.
- The Resources menu no longer repeats the pinned resources; the strip above it
  is the only place they appear.
- The *Pinned — Showing only …* banner is gone. Its *Show all* link now sits at
  the end of the strip while a single resource is shown, so the pin state is one
  row instead of two.
- The Resources menu no longer has *Show me how pinning works*; replay the tour
  from the toolbar popup.
- The overview's *Events* pill is gone, along with the *Show events* checkbox
  that briefly replaced it: the toolbar popup's **Luma events in Booking
  Overview** row is the only switch for merging the space's events into the
  cards. A pill gave no hint that it toggled anything, and a second control in
  the header duplicated the popup.
- The popup's two event rows are named *Luma events in overview* and
  *Luma events in heatmap*, so it is clear which view each one affects.
  Both default to on, and each one now controls only its own view: turning the
  overview's events off no longer removes the heatmap dots.
- The overview moved out of the Resources menu into its own **Booking Overview**
  item in the portal navigation, right after Resources — with an *Overview*
  button in the bottom dock on narrow windows. It is a separate entry point, so
  it stays when the Resources menu is switched off.
- The 4 × 28 bookings heatmap labels each column with its weekday (Mon … Sun)
  and puts the day-of-month numbers under the squares instead of above them, so
  the columns read as days of the week first. Hovering a weekday or a square
  still gives the full date.

## [1.0.2] - 2026-11-06

**Summary**

- The extension now asks only for the permissions it needs: storage, your portal and the space's events calendar.

### Removed

- Support for adding other Nexudus portals from the popup. It needed the
  `scripting` permission, the optional `https://*/*` host permission and a
  wildcard `https://*.spaces.nexudus.com/*`, which is what the Web Store flags
  as overly broad and what slows a review down. The extension now asks for
  `storage` alone and for two hosts: the MotionLab.Berlin portal's API and
  Luma's public event API. The implementation is kept on the `runtime-portals`
  branch; another space forks it and changes `config.portal.origin`,
  `config.portal.webAddress`, the manifest's `content_scripts.matches` and its
  `host_permissions` entry.

## [1.0.1] - 2026-11-06

**Summary**

- First Chrome Web Store release, with a small display fix on workshop rows.

First release published to the Chrome Web Store.

### Fixed

- The expand chevron on workshop and Luma rows no longer wraps onto a line of
  its own when the title and badge fill the row, where it read as a stray dot.

## [1.0.0] - 2026-11-05

**Summary**

- First release: the resources menu, pinnable machines, the pinned-resources overview with your own bookings, and optional Luma events.

First release, published as **Members portal, you had one job**.

### Added

- A **Filters** item in the portal navigation that lists every resource type and
  its groups, so one click opens that group's bookings instead of
  *Bookings → Machines → Filters → Group → Close*. Below 1200 px a **Filters**
  button in the bottom dock opens the same list as a sheet.
- Pinnable resources. The pin button next to a resource keeps it at the top of
  the menu, and clicking a pin opens the calendar filtered to that one resource,
  with a banner linking back to its group.
- A pinned resources overview, both as a standalone page from the toolbar popup
  and as an overlay inside the portal (**Alt+O**, or the **Overview →** pill at
  the top of the Filters menu). One card per pinned resource shows the next 14
  days of bookings and workshop reservations, grouped by day, with expandable
  descriptions and an unpin button.
- A **My bookings** card that collects your own bookings across every resource,
  linking each one to its portal edit page.
- Optional **Luma events**: upcoming MotionLab.Berlin events are merged into
  every card with an *Event* badge and a lazily loaded description. The public
  Luma API only allows `luma.com` as a CORS origin, so a background service
  worker proxies the requests and caches the results.
- A toolbar popup with toggles for *Block location prompt* and *Luma events*,
  the pinned resource list, the group cache status and a link to the overview.
- Support for any Nexudus members portal, not just the built-in one. The popup
  has a **Members portal** field: enter another space's address, accept the
  site-access prompt, and the extension registers its content script for that
  origin at runtime (`chrome.scripting`). Added portals are listed with a
  **Remove** button, and the background worker re-checks registrations and
  permissions on every browser start.

### Changed

- Booking links open the calendar view instead of the list view. Choosing *List*
  in the portal's own *View* dropdown still works and is remembered per tab.
- The extension is now called **Members portal, you had one job** (previously
  *Nexudus Portal+*), including the Safari app name, the bundle identifier, the
  npm package name and the build artifacts. The name avoids a third-party
  trademark; the description still says which portals it works with.
- The internal namespace prefix is `onejob` — `onejob:pins`, `OneJobUrl`,
  `.onejob-*` classes and the `?onejob-resource=` query parameter — instead of
  `nxplus`. Pins, settings and the mirrored session from the old keys are not
  carried over; re-pin and open the portal once after updating.
- The manifest asks for the `scripting` permission and the optional host
  permission `https://*/*`, and `web_accessible_resources` matches `https://*/*`
  instead of the one portal origin, so a portal added at runtime can load the
  page-world script.
- Overview links (*Open portal*, *My bookings*, booking edit pages, resource
  calendars and event links) follow the portal that mirrored the session instead
  of the hard-coded origin, so they stay correct on other spaces.
- Luma events are limited to the built-in portal: `config.luma.source` belongs
  to MotionLab.Berlin, so the toggle is disabled while another space is active
  rather than merging the wrong space's events.

### Fixed

- The portal's location prompt no longer appears on every visit. The extension
  hides `navigator.geolocation` before the app boots, which makes the portal
  skip the request; the popup toggle restores the real API.
- The pinned calendar's Previous/Next buttons step the visible date range
  instead of scrolling a resource grid that holds a single resource.
- Leaving a pinned view resets the portal's cached, filtered resource list, while
  reloading the pinned view keeps it.
- The banner's *Show all* link keeps the resource's group, so the calendar
  returns to the same category instead of the first resource of the whole type.
- Overview times match the portal calendar: the `/en/...` feeds are UTC instants
  and are converted to the browser timezone, while `/api/public/bookings/my`
  returns naive local times that are used as-is.
