/**
 * Shared configuration for the Members portal, you had one job extension.
 *
 * Loaded first in both worlds: the isolated content-script world and the page
 * world (see content.js / page.js). Everything here is plain data so it can be
 * shipped as a classic script in both Chrome and Safari.
 */
(() => {
  "use strict";

  const config = {
    portal: {
      /**
       * The built-in portal: the manifest ships a content script for it and the
       * only host permission for a portal, so it needs no prompt. To run on a
       * different space, change this, `webAddress`, the manifest's
       * `content_scripts.matches` and its `host_permissions` entry, then
       * rebuild — every Nexudus space lives on its own domain.
       */
      origin: "https://members.motionlab.berlin",
      /** Fallback when the web address cannot be read from the current URL. */
      webAddress: "motionlabberlin",
      /** Cookie (set by the portal itself) holding the JSON auth session. */
      authCookie: "AUTH_TOKEN",
    },

    api: {
      /**
       * Nexudus serves each space from its own subdomain; the generic host
       * answers 500 for the public endpoints.
       */
      baseUrlTemplate: "https://{webAddress}.spaces.nexudus.com",
      fallbackBaseUrl: "https://spaces.nexudus.com",
      /** Returns { Resources: [...], NetworkResources: [...], ResourceTypes: [...] }. */
      resourcesPath: "/api/public/resources/published/details",
      timeoutMs: 15000,
    },

    /** Which bookings view the extension falls back to. */
    defaultView: "calendar",

    /** Default for the popup's single-character keyboard shortcuts toggle. */
    keyboardShortcuts: { enabled: true },

    /**
     * The portal asks for the browser location on every page load (it feeds the
     * AI assistant). Safari only remembers a denial for a day, so the prompt
     * comes back each visit. Hiding `navigator.geolocation` makes the portal
     * take its "not supported" branch instead. This is only the default for the
     * popup's "Block location prompt" toggle (`geoBlockPrompt`).
     */
    geo: { blockPrompt: true },

    /**
     * Keyboard shortcut that opens the pinned resources overview from the
     * portal. Modifiers joined with "+" (alt, ctrl, meta, shift) plus one key,
     * e.g. "alt+o". Matched on the physical key, so it survives Option/Alt
     * layouts that type a different character.
     */
    overview: {
      shortcut: "alt+o",
      /**
       * Booking the gap before or after a row in the overview. The dialog only
       * asks for a duration; `presets` are the quick choices in minutes.
       * `slotSnapMinutes` controls Week view start-time snapping only.
       */
      booking: {
        presets: [30, 60, 120],
        slotSnapMinutes: 15,
        maxDurationMinutes: 24 * 60,
        /** The dialog's first duration, capped by the gap and platform interval. */
        defaultMinutes: 60,
      },
    },

    /**
     * The resource statistics screen, opened from the One Job menu (and the
     * `shortcut`). Periods end today; bookings are fetched whole-month at a
     * time and the compact times are cached in `onejob:stats-cache`. `bands`
     * are booked hours per day, matching the colour scale on the resource
     * tiles.
     */
    stats: {
      label: "Resource statistics",
      shortcut: "alt+s",
      defaultPeriod: "12m",
      bands: [0.5, 1.5, 3],
      /** The current month changes; past months change rarely. */
      cacheTtlMs: 15 * 60 * 1000,
      pastCacheTtlMs: 24 * 60 * 60 * 1000,
      /** Parallel month requests; the portal handles a handful at a time. */
      concurrency: 3,
      /** Drop the oldest cached months above this many characters of JSON. */
      maxCacheBytes: 2000000,
    },

    /**
     * The availability grid above a single-resource calendar: the next 28
     * days as columns and a continuous 06:00–24:00 axis. Bookings and
     * reservations are drawn at their exact times, leaving free time empty
     * instead of asking the member to decode a heatmap share.
     */
    dayGrid: {
      /** Default for the popup's "Resource availability" toggle. */
      enabled: true,
      /** Default for the popup's "Luma events in availability grid" toggle. */
      events: true,
      /** Columns: today plus the next 27 days. */
      daysBack: 0,
      daysAhead: 28,
      /** Visible vertical axis: 06:00 at the top through midnight at the bottom. */
      hourFrom: 6,
      hourTo: 24,
    },

    /**
     * The category week view: every resource of a menu group (or of the
     * calendar on screen) side by side. The Caro layout has seven days across
     * with one narrow column per resource inside each day on a vertical hour
     * axis; the Yannik Kiosk layout transposes that grid so time runs horizontally.
     * The hour window grows to include any booking outside
     * `hourFrom`–`hourTo`. Luma events follow the overview's "Luma events"
     * switch.
     */
    weekGrid: {
      /** Default for the popup's "Caro Week View" toggle. */
      enabled: true,
      /** Default for the popup's related-machine colours setting. */
      machineColors: true,
      /** Default time-axis layout; the view's layout switch stores the choice. */
      layout: "vertical",
      /** Single-key shortcuts that open or select each layout. */
      shortcut: "c",
      horizontalShortcut: "y",
      label: "Caro Week View",
      horizontalLabel: "Yannik Kiosk View",
      verticalShortLabel: "Caro",
      horizontalShortLabel: "Yannik",
      /** Label of the group's row in the Resources submenu. */
      menuLabel: "Caro Week View",
      /** Label of the button above the calendar. */
      buttonLabel: "Caro Week View",
      hourFrom: 6,
      hourTo: 22,
      /** A week is refetched when older than this; the open view refreshes each minute. */
      cacheTtlMs: 30 * 1000,
      refreshMs: 60 * 1000,
    },

    /**
     * The feature tour on the first portal visit. `version` is the "seen"
     * marker (`settings.onboardingVersion`): bump it to show the tour again
     * after rewriting it. The pin and entry steps use the One Job menu, so the
     * tour does not run while that menu is switched off.
     */
    onboarding: {
      enabled: true,
      version: 3,
      delayMs: 900,
      /**
       * The settings the tour's settings step previews, in the popup's order.
       * `key` is a field of `settings`; all of them are on unless false.
       * `tests/popup.test.mjs` checks every label against popup.html.
       */
      settings: [
        { key: "calendarDefault", label: "Calendar as default view" },
        { key: "portalCalendar", label: "Portal calendar" },
        { key: "dayGrid", label: "Resource availability" },
        { key: "dayGridEvents", label: "Luma events in availability grid" },
        { key: "machineColors", label: "Machine colours in Caro Week View" },
        { key: "lumaEvents", label: "Luma events in overview" },
        { key: "navMenu", label: "One Job in the main menu" },
        { key: "singleKeyShortcuts", label: "Single-key shortcuts" },
        { key: "geoBlockPrompt", label: "Block location prompt" },
      ],
    },

    /**
     * The release-notes page and the after-update "what's new" dialog. The
     * data is generated from CHANGELOG.md into lib/release-notes.js; the
     * background worker writes `notesRequest`/`notesFrom` when the extension
     * updates, and the next portal visit shows the summaries of the versions
     * since then, once.
     */
    releaseNotes: {
      enabled: true,
      /** Wait before the dialog opens, so it does not fight the page boot. */
      whatsNewDelayMs: 1600,
      /** At most this many version blocks in the dialog; the page has all. */
      maxVersions: 3,
    },

    /**
     * Upcoming Luma events merged into the overview cards, mirroring the
     * Django app's `Space.luma_source`. A public Luma user (`usr-…`) or
     * calendar (`cal-…`) API ID, or any luma.com URL containing one.
     */
    luma: {
      source: "usr-csfrCNKvDVPwE0L",
      /** Default for the popup's "Luma events in overview" toggle. */
      enabled: true,
      /**
       * The public endpoints luma.com itself uses; they need no API key but
       * are undocumented. Only the background worker calls them, because
       * content scripts are subject to CORS and Luma only allows luma.com.
       */
      apiBaseUrl: "https://api.luma.com",
      pageSize: 50,
      maxPages: 10,
      cacheTtlMs: 5 * 60 * 1000,
      detailCacheTtlMs: 60 * 60 * 1000,
      timeoutMs: 15000,
    },

    nav: {
      enabled: true,
      /** Label of the injected top-level feature menu. */
      label: "One Job",
      /** Label of the nested resource browser inside it. */
      resourcesLabel: "Resources",
      /** Label of the booking-overview row in the feature menu. */
      overviewLabel: "Booking Overview",
      /** Label of the quick-open row in the feature menu. */
      pickerLabel: "Quick Pick Resource",
      /** Label of the keyboard-shortcuts row in the feature menu. */
      helpLabel: "Keyboard shortcuts",
      /** Label of the feature-tour row in the feature menu. */
      tourLabel: "Feature tour",
      /** Label of the release-notes row in the feature menu. */
      notesLabel: "What's new",
      /** Label of the last row in the feature menu: the support link. */
      supportLabel: "Buy me a coffee",
      /** Where that row goes; opened in a new tab. */
      supportUrl: "https://buymeacoffee.com/tiktuk",
      /** Turn "Machines: 3D printing" into "3D printing" in the menu. */
      stripGroupPrefix: true,
      /** Hide types that have no resource groups. */
      hideEmptyTypes: true,
      /**
       * Query parameter that narrows the calendar to one resource. The value is
       * the Nexudus resource id; the portal itself ignores it (see page.js).
       */
      resourceParam: "onejob-resource",
    },

    /**
     * "Where is Paul?" — the Easter egg at the bottom of the One Job menu. A
     * radar scope where Paul leads a boids flock of members around the
     * workshop. The movement tunables (speeds, weights, the flock's turning
     * circle) live in lib/radar.js.
     */
    radar: {
      label: "Where is Paul?",
      /** Single-key shortcut that opens the radar. */
      shortcut: "g",
      /**
       * The people the legend claims are looking for him, rolled fresh on
       * every open as a whole number in `[min, max]`. lib/radar-view.js draws
       * one dot per person, thinned above `DOT_CAP`.
       */
      seekers: [1, 200],
    },

    cache: {
      /** Resource groups change rarely; six hours keeps the menu instant. */
      groupsTtlMs: 6 * 60 * 60 * 1000,
      /** Bump to invalidate cached payloads after changing their shape. */
      groupsVersion: 5,
      /** Shape of the statistics cache; bump when its records change. */
      statsVersion: 1,
    },

    /**
     * Nexudus `SystemResourceType` -> URL slug used by
     * /<webAddress>/bookings/<slug>/<view>. Mirrors the portal's own mapping.
     */
    resourceTypeSlugs: {
      1: "meeting-rooms",
      2: "hot-desks",
      3: "private-offices",
      4: "event-spaces",
      5: "labs",
      6: "kitchens",
      7: "treatment-rooms",
      9: "storage-units",
      10: "machines",
      11: "day-passes",
      12: "phone-booths",
      13: "studios",
      14: "car-parks",
      99: "other-resources",
    },

    /** Used only when the portal's own menu does not expose a label. */
    resourceTypeLabels: {
      1: "Meeting rooms",
      2: "Hot desks",
      3: "Private offices",
      4: "Event spaces",
      5: "Labs",
      6: "Kitchens",
      7: "Treatment rooms",
      9: "Storage units",
      10: "Machines",
      11: "Day passes",
      12: "Phone booths",
      13: "Studios",
      14: "Car parks",
      99: "Other resources",
    },

    /** Preferred column order for the menu; unknown types go last. */
    resourceTypeOrder: [
      "machines",
      "labs",
      "meeting-rooms",
      "event-spaces",
      "hot-desks",
      "private-offices",
      "studios",
      "storage-units",
    ],

    /**
     * External tools shown in the calendar header when the scope matches.
     * `type` and `group` are optional filters; the group may be written with
     * or without the portal's "Machines:" prefix and trailing space. Optional
     * `resourceIds` narrows a link to individual resources.
     */
    usefulLinks: [
      {
        label: "MotionLab CNC Feeds & Speeds Calculator",
        url: "https://tiktuk.github.io/cncfeedspeed/",
        type: "machines",
        group: "CNC Machining",
      },
    ],

    storageKeys: {
      settings: "onejob:settings",
      groups: "onejob:groups",
      /** Pinned resources: [{ id, name, group, type }]. */
      pins: "onejob:pins",
      /**
       * Portal session for the pinned-overview page:
       * { accessToken, webAddress, origin, expiresAt, savedAt }.
       */
      session: "onejob:session",
      /**
       * Cached statistics: { version, webAddress, months: { "YYYY-MM":
       * { fetchedAt, records: [[id, resourceId, start, end], ...] } } }.
       * Booking times only; no member names.
       */
      statsCache: "onejob:stats-cache",
      refreshRequest: "onejob:refresh-request",
      /** Timestamp written by the popup's "Replay the pinning tour" button. */
      tourRequest: "onejob:tour-request",
      /** Timestamp written by the background worker when the extension updates. */
      notesRequest: "onejob:notes-request",
      /** The version that update came from; decides which notes are new. */
      notesFrom: "onejob:notes-from",
      /** Mirror of `settings` in the page's localStorage (read synchronously). */
      settingsCache: "onejob:settings-cache",
      /** sessionStorage marker for the pinned resource of the current tab. */
      pinnedSession: "onejob:pinned-resource",
    },
  };

  globalThis.OneJobConfig = config;
})();
