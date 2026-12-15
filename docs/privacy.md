# Privacy Policy — Members portal, you had one job

Last updated: 14 December 2026

**Members portal, you had one job** is a browser extension that adds resource
filters, pinned single-resource calendars, a pinned-resources overview and a
resource statistics screen to Nexudus members portals. This policy describes
exactly what it handles.

The short version: the extension has no servers, no analytics and no accounts.
It reads your bookings from your own members portal, using the session you are
already signed in with, and keeps your settings on your device. It creates or
cancels a booking only when you confirm it in the overview, and that request
goes to your own portal.

## What the extension handles

- **Your portal session.** The members portal issues a session token when you
  sign in. The extension keeps a copy of it on your device so the overview page
  can read your bookings without asking you to open the portal again. It is
  sent only to your own portal, and only to fetch your bookings.
- **Your pins and settings.** Which resources you pinned, the ten toggles
  in the toolbar popup — including whether related machines are coloured in the
  Caro Week View and whether single-key shortcuts are enabled — and whether the
  week grid uses the vertical Caro or horizontal Yannik Kiosk layout.
- **Resource groups and bookings.** The extension reads the portal's resource
  list (type, group, name, bookable capacity and public image metadata) to
  build the One Job menu's resource browser and calendar header, and booking
  records to fill the overview cards and Caro Week View. Booking records
  include the name of the member who booked a shared resource, which the portal
  already shows you on its own calendar.
- **Resource statistics.** Booking times for the resources published in the
  portal are aggregated on your device to show the statistics screen. The
  cached records contain only the booking id, the resource id and the booking's
  start and end; member names, email addresses and notes are discarded.
- **Your portal page.** The extension reads the portal's own navigation labels
  and address to build the resource browser and to keep the calendar view when
  you navigate.
- **A booking you confirm.** The overview and Caro Week View can book the slot just before or after
  a booking or workshop reservation, and cancel one of your own bookings with
  one of the portal's cancellation reasons. The dialog shows the resource, the
  times, the member it books for and the price the portal quotes; nothing is
  sent until you press *Confirm booking* or *Cancel booking*. That one request
  goes to your own portal, through the same endpoints its own pages use.

## What the extension does not do

- It does not read your location. It suppresses the portal's own location
  prompt, which you can turn back on in the popup.
- It does not read your browsing history, and it runs on no site other than the
  MotionLab.Berlin members portal and that space's own booking API.
- It does not use cookies, analytics, telemetry, advertising or tracking of any
  kind.
- It does not create an account, and it does not send anything to the
  developer.

## Where data is stored

Everything stays on your device, in the extension's own local storage:

- Pins and settings, including the week-view machine-colours and layout
  preferences and the single-key shortcuts preference.
- A cached copy of the resource groups and their public capacity and image
  metadata, so the resource browser, calendar header and availability grid open
  instantly.
- The portal session, so the overview page works without reopening the portal.
- A one-time update marker: when the extension updates, it stores the time and
  the previous version number so the next portal visit can show what changed. It
  is cleared as soon as that visit has picked it up, and holds nothing about
  you.
- A cached copy of the booking times used by the statistics screen (resource id,
  start and end; no member names), so it opens instantly. The current month is
  refreshed every 15 minutes and past months once a day.

None of it is synced to your browser account or to any server. Removing the
extension deletes it.

## What leaves your device

Only requests to services you already use:

- **Your members portal** (your space's Nexudus address), with your own session,
  to read the resource list, public resource images and your bookings and,
  when you confirm one in the overview, to create or cancel that booking.
- **The space's public events calendar** (Luma's public API), to list upcoming
  events in the overview and mark them on the calendar availability grid. Only public
  event data is requested; nothing about you is sent. This can be turned off
  with the popup's two Luma event toggles.

Both requests go directly from your browser. No intermediary, proxy or service
of ours is involved.

## Third parties

The extension talks to the same two services the members portal itself uses:
Nexudus, which hosts the portal and your bookings, and Luma, which hosts the
space's public event calendar. Their own privacy policies govern the data they
hold; the extension adds nothing to it. No data is sold, rented or shared with
anyone else.

## Your controls

- Unpin a resource from the menu or from its card in the overview.
- Turn features and single-key shortcuts on or off in the toolbar popup.
- Cancel one of your own bookings from the overview; the extension sends that
  cancellation to your portal with the reason you pick.
- Uninstall the extension to delete everything it stored.

## Changes to this policy

If a future version of the extension handles data differently, this page will
be updated before that version is released, and the change will be listed in
the extension's changelog.

## Contact

Questions about this policy: tukodeb@gmail.com, or open an issue at
<https://github.com/tiktuk/members-portal-you-had-one-job/issues>.
