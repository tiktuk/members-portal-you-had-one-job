/**
 * Members portal, you had one job content script (isolated world).
 *
 * Responsibilities:
 *  1. Rewrite a bookings "list" URL to "calendar" before the SPA boots.
 *  2. Inject page.js into the page world to cover client-side navigation.
 *  3. Add a "One Job" menu to the portal's main navigation: its feature
 *     shortcuts, with the resource type/group browser as a nested section.
 */
(() => {
  "use strict";

  const cfg = globalThis.OneJobConfig;
  const U = globalThis.OneJobUrl;
  const K = globalThis.OneJobKeyboardShortcuts;
  const G = globalThis.OneJobGroups;
  const S = globalThis.OneJobStats;
  const O = globalThis.OneJobOverview;
  const T = globalThis.OneJobTour;
  const W = globalThis.OneJobWeekGrid;
  if (!cfg || !U || !K || !G) return;

  const NAV_ID = "onejob-nav-item";
  const MENU_ID = "onejob-menu";
  const DOCK_ID = "onejob-dock-button";
  const SHEET_ID = "onejob-sheet";
  const PINS_BAR_ID = "onejob-pins-bar";
  const PINS_BAR_WRAP_ID = "onejob-pins-bar-wrap";
  const DAY_GRID_ID = "onejob-day-grid";
  const DAY_GRID_WRAP_ID = "onejob-day-grid-wrap";
  const DEFAULT_SETTINGS = {
    calendarDefault: true,
    navMenu: true,
    dayGrid: cfg.dayGrid?.enabled !== false,
    dayGridEvents: cfg.dayGrid?.events !== false,
    weekGrid: cfg.weekGrid?.enabled !== false,
    machineColors: cfg.weekGrid?.machineColors !== false,
    singleKeyShortcuts: cfg.keyboardShortcuts?.enabled !== false,
    geoBlockPrompt: cfg.geo?.blockPrompt !== false,
    portalCalendar: true,
    weekGridLayout: cfg.weekGrid?.layout || "vertical",
    /** `cfg.onboarding.version` once the pinning tour has been shown. */
    onboardingVersion: 0,
  };
  const hasExtensionApis = typeof chrome !== "undefined" && Boolean(chrome.runtime && chrome.runtime.id);

  const FUNNEL_ICON =
    '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 24 24" height="1em" width="1em" aria-hidden="true"><path d="M3 5h18l-7.5 8.6V20L10.5 18v-4.4L3 5z"></path></svg>';
  const CHEVRON_ICON =
    '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 512 512" height="12" width="12" aria-hidden="true"><path d="M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z"></path></svg>';
  const OVERVIEW_ICON =
    '<svg viewBox="0 0 24 24" height="1em" width="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect></svg>';
  const WEEK_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"></rect><path d="M3 9h18"></path><path d="M9 9v12"></path><path d="M15 9v12"></path></svg>';
  const KIOSK_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="2"></rect><path d="M3 9h18"></path><path d="M3 15h18"></path></svg>';
  const STATS_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10"></path><path d="M10 20V4"></path><path d="M16 20v-7"></path><path d="M2 20h20"></path></svg>';
  const SEARCH_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4.2-4.2"></path></svg>';
  const HELP_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 9a2.5 2.5 0 0 1 4.9.8c0 1.7-2.4 2.1-2.4 3.7"></path><path d="M12 17h.01"></path></svg>';
  const TOUR_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path><path d="m10 8 5 4-5 4z"></path></svg>';
  const NOTES_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path><path d="M9 13h6"></path><path d="M9 17h6"></path></svg>';
  const RADAR_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1.2" fill="currentColor"></circle><path d="M12 3v2.5"></path><path d="M12 18.5V21"></path><path d="M3 12h2.5"></path><path d="M18.5 12H21"></path></svg>';
  const COFFEE_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"></path><path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17"></path><path d="M8 3v2"></path><path d="M12 2v3"></path></svg>';
  const PIN_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>';
  const PIN_FILLED_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="currentColor" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>';

  const state = {
    settings: readCachedSettings(),
    groups: null,
    groupsVersion: 0,
    pins: [],
    expandedGroups: new Set(),
    resourcesMenuOpen: false,
    signature: "",
    ensureTimer: 0,
    tour: null,
    tourStarting: false,
    tourPending: false,
    tourRequested: false,
    tourTimer: 0,
    /** Pending after-update "what's new" marker: { at, from } or null. */
    notesUpdate: null,
    notesTimer: 0,
    /** The pin made during the tour's pin step; the availability step follows it. */
    tourPinId: "",
    /** Fetch state of the single-resource availability grid. */
    dayGrid: {
      key: "",
      status: "idle",
      records: [],
      revision: 0,
      error: false,
      attemptedAt: 0,
      /** Space-wide Luma events, fetched through the background worker. */
      lumaStatus: "idle",
      events: [],
      /** The member's own bookings, and who they are in the calendar feed. */
      mineKey: "",
      mineStatus: "idle",
      mine: [],
      me: { id: "", name: "" },
      /** Workshop reservations of the pinned resource (`fullCalendarEvents`). */
      reservedKey: "",
      reservedStatus: "idle",
      reserved: [],
      /** `event: true` copies of workshops from the bookings feed. */
      eventBlocks: [],
      summaryTimer: 0,
      resourcesRequestedAt: 0,
    },
  };

  let activeOverlay = null;
  let portalHelp = null;

  // 1. Must happen synchronously, before the app's own scripts read the URL.
  if (state.settings.calendarDefault !== false && !U.isListAllowed()) {
    const nextPath = U.pathWithView(location.pathname, "calendar");
    if (nextPath) {
      try {
        history.replaceState(history.state, "", `${nextPath}${location.search}${location.hash}`);
      } catch {
        /* ignore */
      }
    }
  }

  // The portal calendar stays out of the way from the first paint when the
  // member hides it; the style rule below is re-evaluated once the stored
  // settings arrive.
  applyPortalCalendarVisibility();

  // 2. Page-world helper (handles pushState/replaceState afterwards).
  injectPageScript(state.settings);

  // 3.
  start();

  async function start() {
    if (hasExtensionApis) {
      state.settings = await loadSettings();
      writeCachedSettings(state.settings);
      applyPortalCalendarVisibility();
      // The page script boots from the (possibly older) cached settings; hand it
      // the stored ones before the portal's bundle runs.
      notifyPage(state.settings);
      chrome.storage.onChanged.addListener(onStorageChanged);
    }
    state.pins = await loadPins();
    rememberSession();

    observeNav();
    scheduleEnsure();

    if (hasExtensionApis) state.tourRequested = await consumeTourRequest();
    // A resumed tour only needs the calendar availability grid, so it does not wait for
    // the group list the menu steps need.
    const resuming = Boolean(readTourResume());
    if (resuming) scheduleTour();
    if (state.settings.navMenu !== false && cfg.nav.enabled) await refreshGroups();
    if (!resuming) scheduleTour();

    if (hasExtensionApis) {
      state.notesUpdate = await readNotesRequest();
      scheduleWhatsNew();
    }
  }

  /* ------------------------------------------------------------------ *
   * Page-world injection
   * ------------------------------------------------------------------ */

  function injectPageScript(settings) {
    if (!hasExtensionApis) return;
    const root = document.head || document.documentElement;
    if (!root) return;
    if (document.querySelector("script[data-onejob-page]")) return;

    const scripts = [
      { file: "lib/config.js" },
      { file: "lib/url.js" },
      { file: "lib/keyboard-shortcuts.js" },
      { file: "page.js", config: settings },
    ];

    for (const { file, config } of scripts) {
      const element = document.createElement("script");
      element.src = chrome.runtime.getURL(file);
      element.async = false;
      element.dataset.onejobPage = "1";
      if (config) element.dataset.config = JSON.stringify(config);
      root.appendChild(element);
    }
  }

  function notifyPage(settings) {
    try {
      window.postMessage({ type: "onejob:settings", settings }, location.origin);
    } catch {
      /* ignore */
    }
  }

  /* ------------------------------------------------------------------ *
   * Navigation menu
   * ------------------------------------------------------------------ */

  function observeNav() {
    const observer = new MutationObserver(() => scheduleEnsure());
    observer.observe(document.documentElement, { childList: true, subtree: true });

    document.addEventListener("click", onDocumentClick, true);
    document.addEventListener("keydown", onPortalKeydown);
    window.addEventListener("popstate", scheduleEnsure);
    // The pins strip moves between <main> and its parent when the portal's
    // responsive layout switches (personal pages are a flex row from 992px).
    window.addEventListener("resize", scheduleEnsure);

    // Safety net for SPA route changes that do not mutate the navigation DOM.
    setInterval(() => {
      if (state.signature !== currentSignature()) scheduleEnsure();
    }, 1000);
  }

  function scheduleEnsure() {
    if (state.ensureTimer) return;
    state.ensureTimer = setTimeout(() => {
      state.ensureTimer = 0;
      ensureNav();
    }, 60);
  }

  function currentSignature() {
    return [
      location.pathname,
      location.search,
      state.groupsVersion,
      state.settings.navMenu,
      state.pins.map((pin) => pin.id).join(","),
      currentPinnedId(),
      // The availability grid's future window rolls forward at midnight.
      new Date().toDateString(),
    ].join("|");
  }

  function ensureNav() {
    applyPortalCalendarVisibility();
    ensureKeyboardHelp();
    ensurePinsBar();
    ensureDayGrid();
    if (state.tourPending) maybeStartTour();

    const menuEnabled = state.settings.navMenu !== false && cfg.nav.enabled;
    if (menuEnabled) {
      // Desktop: a dropdown in the main navigation bar.
      const list = findNavList();
      if (list) {
        const item = document.getElementById(NAV_ID);
        if (!item || !list.contains(item)) {
          insertNavItem(list, buildNavItem());
          state.signature = "";
        }
      }

      // Mobile/narrow: a button in the bottom dock that opens a sheet.
      const dock = findDock();
      if (dock) ensureDockButton(dock);
    } else {
      document.getElementById(NAV_ID)?.remove();
      document.getElementById(DOCK_ID)?.remove();
      document.getElementById(SHEET_ID)?.remove();
    }

    if (!menuEnabled) return;

    const signature = currentSignature();
    if (signature !== state.signature) {
      state.signature = signature;
      const item = document.getElementById(NAV_ID);
      if (item) fillMenu(item);
      if (isSheetOpen()) fillSheet();
    }
  }

  function ensureKeyboardHelp() {
    if (!portalHelp && document.body) {
      portalHelp = K.mountHelp(document.body, () => ({
        enabled: state.settings.singleKeyShortcuts !== false,
        bindings: state.settings.singleKeyShortcuts !== false
          ? portalShortcutBindings()
          : [
              { key: "Alt+O", label: "Open Booking Overview" },
              { key: "Alt+S", label: "Open Statistics" },
            ],
      }));
    }
  }

  function portalShortcutBindings({ includeView = true } = {}) {
    const info = U.parseBookingPath(location.pathname);
    const bindings = [
      { key: "o", label: "Open Booking Overview" },
      { key: "s", label: "Open Statistics" },
      { key: "h", label: "Show keyboard shortcuts" },
      { key: "p", label: cfg.nav.pickerLabel || "Quick Pick Resource" },
      { key: SHORTCUTS.radar.key, label: cfg.radar?.label || "Where is Paul?" },
    ];

    if (state.settings.weekGrid !== false && globalThis.OneJobWeekGridView) {
      bindings.push(
        { key: SHORTCUTS.week.key, label: cfg.weekGrid?.label || "Caro Week View" },
        { key: SHORTCUTS.kiosk.key, label: cfg.weekGrid?.horizontalLabel || "Yannik Kiosk View" },
        { key: "b", label: "Book a slot" },
      );
    }
    if (info?.view === "calendar" && !activeOverlay) {
      bindings.push(
        { key: ",", label: "Previous calendar period" },
        { key: ".", label: "Next calendar period" },
      );
    }
    bindings.push({
      key: "k",
      label: "Toggle pin for current resource (single-resource calendar only)",
    });
    if (includeView && activeOverlay?.view?.shortcutBindings) {
      bindings.push(...activeOverlay.view.shortcutBindings());
    }
    return bindings;
  }

  function onPortalKeydown(event) {
    if (event.key === "Escape") {
      if (
        K.isHelpDialog(event) ||
        portalHelp?.isOpen() ||
        activeOverlay?.view?.isHelpOpen?.() ||
        activeOverlay?.view?.hasOpenModal?.()
      ) {
        return;
      }
      closeMenu();
      closeSheet();
      return;
    }

    if (
      K.isHelpDialog(event) ||
      portalHelp?.isOpen() ||
      activeOverlay?.view?.isHelpOpen?.()
    ) {
      return;
    }

    if (!isEditableTarget(event.target)) {
      if (matchesShortcut(event, SHORTCUTS.overview)) {
        event.preventDefault();
        closeMenu();
        closeSheet();
        openOverviewOverlay();
        return;
      }
      if (matchesShortcut(event, SHORTCUTS.stats)) {
        event.preventDefault();
        closeMenu();
        closeSheet();
        openStatsOverlay();
        return;
      }
    }

    if (
      state.settings.singleKeyShortcuts === false ||
      event.defaultPrevented ||
      K.isEditableEvent(event) ||
      K.isInDialog(event) ||
      portalHelp?.isOpen() ||
      activeOverlay?.view?.isHelpOpen?.()
    ) {
      return;
    }

    if (K.matches(event, "h")) {
      event.preventDefault();
      (activeOverlay?.view?.openHelp || portalHelp?.open)?.();
      return;
    }
    if (K.matches(event, "o")) {
      event.preventDefault();
      closeMenu();
      closeSheet();
      openOverviewOverlay();
      return;
    }
    if (K.matches(event, "s")) {
      event.preventDefault();
      closeMenu();
      closeSheet();
      const scope = calendarScope();
      openStatsOverlay(
        scope
          ? { scope: { type: scope.type, group: scope.group, label: scope.categoryLabel } }
          : {},
      );
      return;
    }
    if (K.matches(event, SHORTCUTS.week.key)) {
      if (state.settings.weekGrid === false || !globalThis.OneJobWeekGridView) return;
      event.preventDefault();
      closeMenu();
      closeSheet();
      openWeekOverlay({ scope: defaultWeekScope(), layout: "vertical" });
      return;
    }
    if (K.matches(event, SHORTCUTS.kiosk.key)) {
      if (state.settings.weekGrid === false || !globalThis.OneJobWeekGridView) return;
      event.preventDefault();
      closeMenu();
      closeSheet();
      openWeekOverlay({ scope: defaultWeekScope(), layout: "horizontal" });
      return;
    }
    if (K.matches(event, "p")) {
      event.preventDefault();
      closeMenu();
      closeSheet();
      openResourcePicker();
      return;
    }
    if (K.matches(event, SHORTCUTS.radar.key)) {
      event.preventDefault();
      closeMenu();
      closeSheet();
      openRadarOverlay();
      return;
    }
    if (K.matches(event, "k")) {
      const resource = viewedResource();
      if (!resource) return;
      event.preventDefault();
      closeMenu();
      closeSheet();
      togglePin(resource);
      return;
    }
    if (K.matches(event, "b")) {
      if (state.settings.weekGrid === false || !globalThis.OneJobWeekGridView) return;
      event.preventDefault();
      closeMenu();
      closeSheet();
      // Already open: `b` (re)arms the slot cursor in place.
      if (activeOverlay?.kind === "week" && typeof activeOverlay.view?.armBookingCursor === "function") {
        activeOverlay.view.armBookingCursor();
        return;
      }
      const scope = calendarScope();
      if (scope) {
        openWeekOverlay({ scope, bookingCursor: true });
        return;
      }
      // Off the calendar there is no scope to aim at: pick what to book first.
      openResourcePicker({ booking: true });
      return;
    }

    if (activeOverlay?.view?.handleShortcut?.(event)) return;
  }

  /* ------------------------------------------------------------------
   * Resource picker (quick open)
   * ------------------------------------------------------------------ */

  let resourcePicker = null;
  let pickerIntent = "open";

  function openResourcePicker({ booking = false } = {}) {
    pickerIntent = booking ? "book" : "open";
    const P = globalThis.OneJobResourcePicker;
    if (!P || !document.body) return;
    if (!resourcePicker) {
      resourcePicker = P.mount(document.body, {
        placeholder: "Search resources, categories, pages…",
        onTogglePin: (resource) => togglePin(resource),
        onPick: (item) => {
          // "book" intent: the pick opens Caro Week View scoped to it, with
          // the slot cursor armed — pages fall through to their usual action.
          if (pickerIntent === "book") {
            const scope = pickerScope(item);
            if (scope) {
              openWeekOverlay({ scope, bookingCursor: true });
              return;
            }
          }
          // In Caro Week View a pick re-scopes the open view instead of
          // navigating to the picked calendar.
          const setScope =
            activeOverlay?.kind === "week" && typeof activeOverlay.view?.setScope === "function"
              ? (scope) => activeOverlay.view.setScope(scope)
              : null;
          if (item.kind === "page") {
            location.assign(item.href);
          } else if (item.kind === "overview") {
            openOverviewOverlay();
          } else if (item.kind === "week") {
            openWeekOverlay({
              scope: calendarScope() || rememberedWeekScope() || fallbackWeekScope(),
            });
          } else if (item.kind === "help") {
            (activeOverlay?.view?.openHelp || portalHelp?.open)?.();
          } else if (item.kind === "notes") {
            openReleaseNotes();
          } else if (item.kind === "category") {
            if (setScope) {
              setScope({
                type: item.type || "",
                group: item.group || "",
                label: item.label,
                categoryLabel: item.label,
              });
            } else {
              openCategory(item);
            }
          } else if (setScope) {
            const resource = item.resource;
            setScope({
              type: resource.type || "",
              group: resource.group || "",
              resourceId: resource.id,
              label: item.name,
              categoryLabel:
                G.displayGroupName(resource.group, cfg.nav.stripGroupPrefix) ||
                G.typeLabel(resource.type),
            });
          } else {
            openResource(item.resource);
          }
        },
      });
    }
    resourcePicker.open(() => pickerItems());
    // When the resource list has not been fetched yet (the One Job menu is
    // off), a refresh fills the picker on next open; offer an empty first
    // render instead of blocking the palette on a network call.
    if (!state.groups?.resources?.length) refreshGroups();
  }

  function pickerItems() {
    const pinnedIds = new Set(state.pins.map((pin) => String(pin.id)));
    const pinned = state.pins.map((pin) => pickerItem(pin, true));
    const rest = (state.groups?.resources || [])
      .filter((resource) => !pinnedIds.has(String(resource.id)))
      .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name))
      .map((resource) => pickerItem(resource, false));
    const pages = pickerIntent === "book" ? [] : pickerPageItems();
    return [...pinned, ...pages, ...pickerCategoryItems(), ...rest];
  }

  /** Week-view scope for a picked resource or category (null for pages). */
  function pickerScope(item) {
    if (item.kind === "category") {
      return {
        type: item.type || "",
        group: item.group || "",
        label: item.label,
        categoryLabel: item.label,
      };
    }
    if (item.resource) {
      const resource = item.resource;
      return {
        type: resource.type || "",
        group: resource.group || "",
        resourceId: resource.id,
        label: item.name,
        categoryLabel:
          G.displayGroupName(resource.group, cfg.nav.stripGroupPrefix) ||
          G.typeLabel(resource.type),
      };
    }
    return null;
  }

  function pickerItem(resource, pinned) {
    const type = resource.type || "all";
    const subtitle = [
      G.typeLabel(type),
      G.displayGroupName(resource.group, cfg.nav.stripGroupPrefix),
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      kind: "resource",
      section: pinned ? "Pinned" : "Resources",
      name: resource.name || `Resource ${resource.id}`,
      subtitle,
      pinned,
      resource,
    };
  }

  /** Portal destinations that are not a bookings calendar. */
  function pickerPageItems() {
    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const items = [
      {
        kind: "page",
        section: "Pages",
        name: "My bookings",
        subtitle: "Portal page",
        href: `/${webAddress}/user/activity/bookings`,
      },
      {
        kind: "overview",
        section: "Pages",
        name: "Booking overview",
        subtitle: "My bookings and pinned resources",
      },
    ];
    if (state.settings.weekGrid !== false && globalThis.OneJobWeekGridView) {
      items.push({
        kind: "week",
        section: "Pages",
        name: cfg.weekGrid?.label || "Caro Week View",
        subtitle: "Compare resources side by side",
      });
    }
    items.push({
      kind: "help",
      section: "Pages",
      name: "Help",
      subtitle: "Keyboard shortcuts and feature guide",
    });
    items.push({
      kind: "notes",
      section: "Pages",
      name: cfg.nav.notesLabel || "What's new",
      subtitle: "Release notes",
    });
    return items;
  }

  /**
   * One item per menu type ("All machines") and one per group
   * ("All 3D printing"), in the same order the resource submenu lists them.
   */
  function pickerCategoryItems() {
    const list = findNavList();
    const model = G.buildMenuModel(state.groups?.groupsBySlug || {}, list ? readNavTypes(list) : [], {
      stripPrefix: cfg.nav.stripGroupPrefix,
      hideEmptyTypes: Boolean(state.groups) && cfg.nav.hideEmptyTypes,
    });
    const items = [];
    for (const type of model) {
      items.push({
        kind: "category",
        section: "Categories",
        name: `All ${type.label.toLowerCase()}`,
        subtitle: "Resource type",
        type: type.slug,
        group: "",
        label: type.label,
      });
      for (const group of type.groups) {
        items.push({
          kind: "category",
          section: "Categories",
          name: `All ${group.label}`,
          subtitle: type.label,
          type: type.slug,
          group: group.name,
          label: group.label,
        });
      }
    }
    return items;
  }

  /** Open a resource's single-resource calendar, like a pin chip's link. */
  function openResource(resource) {
    if (!resource?.id) return;
    const type = resource.type || "all";
    const group = resource.group || "";
    const name = resource.name || `Resource ${resource.id}`;
    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const { start, end } = U.currentRange(location.search);
    rememberPinnedResource({ id: resource.id, name, group, type });
    location.assign(
      U.bookingHref({ webAddress, type, view: cfg.defaultView, group, resource: resource.id, start, end }),
    );
  }

  /** Open a type or group calendar, like the menu's "All …" links. */
  function openCategory(item) {
    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const { start, end } = U.currentRange(location.search);
    clearPinnedResource();
    location.assign(
      U.bookingHref({
        webAddress,
        type: item.type || "all",
        view: cfg.defaultView,
        group: item.group || "",
        start,
        end,
      }),
    );
  }

  function findNavList() {
    return (
      document.querySelector("nav.navbar ul.navbar-nav") ||
      document.querySelector("nav ul.navbar-nav") ||
      document.querySelector("nav ul")
    );
  }

  function findBookingsItem(list) {
    const items = [...list.children].filter((element) => element.tagName === "LI" && element.id !== NAV_ID);
    return (
      items.find((item) => item.querySelector('a[href*="/bookings/"]')) ||
      items.find((item) => /booking|buchung|reserva|prenot|réserv|bokning/i.test(item.textContent || "")) ||
      items[0] ||
      null
    );
  }

  function insertNavItem(list, item) {
    const bookings = findBookingsItem(list);
    if (!bookings) {
      list.prepend(item);
      return;
    }
    if (bookings.nextSibling) list.insertBefore(item, bookings.nextSibling);
    else list.appendChild(item);
  }

  /* ------------------------------------------------------------------ *
   * Mobile dock (narrow viewports use a bottom bar instead of the navbar)
   * ------------------------------------------------------------------ */

  function findDock() {
    return (
      document.querySelector('nav[aria-label="Main navigation"]') ||
      document.querySelector("nav[class*='dockNav']")
    );
  }

  function ensureDockButton(dock) {
    const existing = document.getElementById(DOCK_ID);
    if (existing && dock.contains(existing)) return;

    const buttons = [...dock.querySelectorAll("button")].filter((button) => !button.id.startsWith("onejob"));
    const reference = buttons[0];
    if (!reference) return;

    const button = document.createElement("button");
    button.type = "button";
    button.id = DOCK_ID;
    // Reuse the portal's own dock classes so the button looks native.
    button.className = `${reference.className} onejob-dock-button`;
    button.setAttribute("aria-label", cfg.nav.label);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");

    const icon = document.createElement("span");
    if (reference.firstElementChild?.className) icon.className = reference.firstElementChild.className;
    icon.innerHTML = FUNNEL_ICON;
    const label = document.createElement("span");
    if (reference.lastElementChild?.className) label.className = reference.lastElementChild.className;
    label.textContent = cfg.nav.label;
    button.append(icon, label);

    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleSheet();
    });

    const more = buttons.find((candidate) => /more|mehr|más|plus/i.test(candidate.getAttribute("aria-label") || ""));
    if (more) more.parentElement.insertBefore(button, more);
    else reference.parentElement.appendChild(button);
  }

  function ensureSheet() {
    const existing = document.getElementById(SHEET_ID);
    if (existing) return existing;

    const root = document.createElement("div");
    root.id = SHEET_ID;
    root.className = "onejob-sheet-root";
    root.hidden = true;

    const backdrop = document.createElement("div");
    backdrop.className = "onejob-sheet-backdrop";
    backdrop.addEventListener("click", closeSheet);

    const panel = document.createElement("div");
    panel.className = "onejob-sheet-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", cfg.nav.label);

    const header = document.createElement("div");
    header.className = "onejob-sheet-header";
    const title = document.createElement("h2");
    title.className = "onejob-sheet-title";
    title.textContent = cfg.nav.label;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "btn-close";
    close.setAttribute("aria-label", "Close");
    close.addEventListener("click", closeSheet);
    header.append(title, close);

    const body = document.createElement("div");
    body.className = "onejob-sheet-body";

    panel.append(header, body);
    root.append(backdrop, panel);
    document.body.appendChild(root);
    return root;
  }

  function isSheetOpen() {
    const root = document.getElementById(SHEET_ID);
    return Boolean(root && !root.hidden);
  }

  function toggleSheet() {
    if (isSheetOpen()) closeSheet();
    else openSheet();
  }

  function openSheet() {
    const root = ensureSheet();
    fillSheet();
    root.hidden = false;
    document.getElementById(DOCK_ID)?.setAttribute("aria-expanded", "true");
  }

  function closeSheet() {
    const root = document.getElementById(SHEET_ID);
    if (!root || root.hidden) return;
    root.hidden = true;
    document.getElementById(DOCK_ID)?.setAttribute("aria-expanded", "false");
  }

  function fillSheet() {
    const body = ensureSheet().querySelector(".onejob-sheet-body");
    if (body) body.replaceChildren(renderMenuContent({ explicitColumns: false }));
  }

  function buildNavItem() {
    const item = document.createElement("li");
    item.className = "nav-item dropdown onejob-nav-item";
    item.id = NAV_ID;

    const button = document.createElement("button");
    button.type = "button";
    button.className =
      "cursor-pointer nav-link arrow-none d-flex align-items-center gap-1 dropdown-toggle onejob-toggle";
    button.setAttribute("aria-haspopup", "true");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = FUNNEL_ICON;
    button.append(document.createTextNode(cfg.nav.label));
    button.insertAdjacentHTML("beforeend", CHEVRON_ICON);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const wasOpen = menu.classList.contains("show");
      toggleMenu(item);
      // A keyboard click (detail 0) opens straight into the menu; a pointer
      // click leaves focus on the trigger until an arrow key is pressed.
      if (!wasOpen && event.detail === 0) focusMenuItem(item, false);
    });
    button.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      event.stopPropagation();
      if (!menu.classList.contains("show")) toggleMenu(item);
      focusMenuItem(item, event.key === "ArrowUp");
    });

    const menu = document.createElement("div");
    menu.className = "dropdown-menu onejob-menu";
    menu.id = MENU_ID;
    menu.setAttribute("role", "menu");
    // Bootstrap positions [data-bs-popper] menus below their toggle.
    menu.setAttribute("data-bs-popper", "static");
    menu.addEventListener("click", (event) => event.stopPropagation());

    item.append(button, menu);
    return item;
  }

  function toggleMenu(item) {
    const menu = item.querySelector(`#${MENU_ID}`);
    const button = item.querySelector(".onejob-toggle");
    if (!menu || !button) return;
    const open = !menu.classList.contains("show");
    menu.classList.toggle("show", open);
    button.setAttribute("aria-expanded", String(open));
    item.classList.toggle("show", open);
  }

  function closeMenu() {
    const item = document.getElementById(NAV_ID);
    if (!item) return;
    item.querySelector(`#${MENU_ID}`)?.classList.remove("show");
    item.querySelector(".onejob-toggle")?.setAttribute("aria-expanded", "false");
    item.classList.remove("show");
  }

  function onDocumentClick(event) {
    const item = document.getElementById(NAV_ID);
    if (!item || !item.querySelector(`#${MENU_ID}`)?.classList.contains("show")) return;
    if (item.contains(event.target)) return;
    // The tour card floats outside the menu but belongs to it.
    if (state.tour && event.target instanceof Element && event.target.closest("#onejob-tour")) return;
    closeMenu();
  }

  function fillMenu(item) {
    const menu = item.querySelector(`#${MENU_ID}`);
    if (menu) menu.replaceChildren(renderMenuContent({ explicitColumns: true }));
  }

  /**
   * Builds the type/group columns used by both the desktop dropdown and the
   * mobile sheet. `explicitColumns` is only needed for the dropdown, whose
   * width is derived from the content.
   */
  function renderMenuContent({ explicitColumns }) {
    const list = findNavList();
    const types = list ? readNavTypes(list) : [];
    const groupsBySlug = state.groups?.groupsBySlug || {};
    const hasGroups = Boolean(state.groups);
    const model = G.buildMenuModel(groupsBySlug, types, {
      stripPrefix: cfg.nav.stripGroupPrefix,
      hideEmptyTypes: hasGroups && cfg.nav.hideEmptyTypes,
    });

    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const view = cfg.defaultView;
    const { start, end } = U.currentRange(location.search);
    const current = U.parseBookingPath(location.pathname);
    const currentGroup = U.currentGroup(location.search);
    const pinnedId = currentPinnedId();

    const content = document.createElement("div");
    content.className = "onejob-menu-content";
    content.addEventListener("keydown", (event) => onMenuContentKeydown(event, explicitColumns));

    const actions = document.createElement("div");
    actions.className = "onejob-menu-actions";
    const singleKeys = state.settings.singleKeyShortcuts !== false;

    actions.appendChild(
      menuAction({
        label: cfg.nav.overviewLabel || "Booking Overview",
        icon: OVERVIEW_ICON,
        hint: singleKeys ? "O" : "",
        title: `Open ${cfg.nav.overviewLabel || "Booking Overview"}`,
        className: "onejob-menu-action-overview",
        onSelect: () => openOverviewOverlay(),
      }),
    );

    actions.appendChild(
      menuAction({
        label: cfg.nav.pickerLabel || "Quick Pick Resource",
        icon: SEARCH_ICON,
        hint: singleKeys ? "P" : "",
        title: "Search resources, categories, pages and help",
        className: "onejob-menu-action-picker",
        onSelect: () => openResourcePicker(),
      }),
    );

    if (state.settings.weekGrid !== false && globalThis.OneJobWeekGridView) {
      actions.appendChild(
        menuAction({
          label: cfg.weekGrid?.label || "Caro Week View",
          icon: WEEK_ICON,
          hint: singleKeys ? "C" : "",
          title: `Open ${cfg.weekGrid?.label || "Caro Week View"}`,
          className: "onejob-menu-action-week",
          onSelect: () => openWeekOverlay({ scope: defaultWeekScope(), layout: "vertical" }),
        }),
      );
      actions.appendChild(
        menuAction({
          label: cfg.weekGrid?.horizontalLabel || "Yannik Kiosk View",
          icon: KIOSK_ICON,
          hint: singleKeys ? "Y" : "",
          title: `Open ${cfg.weekGrid?.horizontalLabel || "Yannik Kiosk View"}`,
          className: "onejob-menu-action-kiosk",
          onSelect: () => openWeekOverlay({ scope: defaultWeekScope(), layout: "horizontal" }),
        }),
      );
    }

    content.appendChild(actions);

    const resources = document.createElement("div");
    resources.className = "onejob-resources-submenu";

    const resourcesOpen = state.resourcesMenuOpen;
    const panelId = explicitColumns ? "onejob-resources-panel-menu" : "onejob-resources-panel-sheet";
    const resourcesToggle = document.createElement("button");
    resourcesToggle.type = "button";
    resourcesToggle.className = "onejob-resources-toggle";
    resourcesToggle.setAttribute("role", "menuitem");
    resourcesToggle.setAttribute("aria-expanded", String(resourcesOpen));
    resourcesToggle.setAttribute("aria-controls", panelId);
    resourcesToggle.title = `${resourcesOpen ? "Hide" : "Show"} resource types and groups`;
    resourcesToggle.innerHTML = FUNNEL_ICON;

    const resourcesLabel = document.createElement("span");
    resourcesLabel.className = "onejob-resources-label";
    resourcesLabel.textContent = cfg.nav.resourcesLabel || "Resources";
    const resourcesChevron = document.createElement("span");
    resourcesChevron.className = "onejob-group-chevron";
    resourcesChevron.innerHTML = CHEVRON_ICON;
    resourcesToggle.append(resourcesLabel, resourcesChevron);
    resourcesToggle.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleResourcesMenu();
    });
    resources.appendChild(resourcesToggle);

    const panel = document.createElement("div");
    panel.className = "onejob-resources-panel";
    panel.id = panelId;
    panel.hidden = !resourcesOpen;

    const columns = document.createElement("div");
    columns.className = "onejob-columns";
    if (explicitColumns) {
      // The menu sizes to its content, so the track count has to be explicit.
      columns.style.gridTemplateColumns = `repeat(${Math.min(Math.max(model.length, 1), 4)}, minmax(160px, 1fr))`;
    }

    for (const type of model) {
      const section = document.createElement("div");
      section.className = "onejob-section";

      const title = document.createElement("div");
      title.className = "onejob-section-title";
      title.textContent = type.label;
      section.appendChild(title);

      section.appendChild(
        menuLink({
          label: `All ${type.label.toLowerCase()}`,
          href: U.bookingHref({ webAddress, type: type.slug, view, start, end }),
          active: current?.type === type.slug && !currentGroup && !pinnedId,
          onActivate: clearPinnedResource,
        }),
      );

      for (const group of type.groups) {
        const key = groupKey(type.slug, group.name);
        const resourcesInGroup = resourcesForGroup(type.slug, group.name);
        const expanded = state.expandedGroups.has(key);
        const groupHref = U.bookingHref({
          webAddress,
          type: type.slug,
          view,
          group: group.name,
          start,
          end,
        });
        const groupActive = current?.type === type.slug && currentGroup === group.name && !pinnedId;

        const row = document.createElement("div");
        row.className = "onejob-group-row";
        if (resourcesInGroup.length) {
          row.appendChild(groupToggle({ group, key, expanded, active: groupActive }));
        } else {
          // A group with no resources cannot expand, so it keeps the link.
          row.appendChild(
            menuLink({
              label: group.label,
              title: group.name,
              href: groupHref,
              active: groupActive,
              onActivate: clearPinnedResource,
            }),
          );
        }
        section.appendChild(row);

        if (resourcesInGroup.length) {
          const resourceList = document.createElement("div");
          resourceList.className = "onejob-resource-list";
          resourceList.hidden = !expanded;

          for (const resource of resourcesInGroup) {
            const resourceRow = document.createElement("div");
            resourceRow.className = "onejob-resource-row";
            resourceRow.dataset.resourceId = String(resource.id);
            resourceRow.appendChild(
              menuLink({
                label: resource.name || `Resource ${resource.id}`,
                title: resource.name || resource.id,
                href: U.bookingHref({
                  webAddress,
                  type: type.slug,
                  view,
                  group: group.name,
                  resource: resource.id,
                  start,
                  end,
                }),
                active: pinnedId === resource.id,
                onActivate: () => rememberPinnedResource({ ...resource, type: type.slug }),
              }),
            );
            resourceRow.appendChild(pinButton({ ...resource, type: type.slug }));
            resourceList.appendChild(resourceRow);
          }

          // The group's own calendar lives here now: the group name opens the
          // list, so this is the only way to that whole group.
          const allRow = document.createElement("div");
          allRow.className = "onejob-resource-row";
          allRow.appendChild(
            menuLink({
              label: "Show all",
              title: `Show all ${group.label}`,
              href: groupHref,
              onActivate: clearPinnedResource,
            }),
          );
          resourceList.appendChild(allRow);

          const statsRow = document.createElement("div");
          statsRow.className = "onejob-resource-row";
          const statsButton = document.createElement("button");
          statsButton.type = "button";
          statsButton.className = "onejob-link onejob-stats-link";
          statsButton.title = `Statistics for ${group.label}`;
          statsButton.setAttribute("aria-label", `Statistics for ${group.label}`);
          statsButton.append(document.createTextNode("Statistics"));
          statsButton.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            closeMenu();
            closeSheet();
            openStatsOverlay({
              scope: { type: type.slug, group: group.name, label: group.label },
            });
          });
          statsRow.appendChild(statsButton);
          resourceList.appendChild(statsRow);

          if (state.settings.weekGrid !== false && globalThis.OneJobWeekGridView) {
            const weekRow = document.createElement("div");
            weekRow.className = "onejob-resource-row";
            const weekButton = document.createElement("button");
            weekButton.type = "button";
            weekButton.className = "onejob-link onejob-stats-link";
            weekButton.title = `Caro Week View of all ${group.label}`;
            weekButton.setAttribute("aria-label", `Caro Week View of all ${group.label}`);
            weekButton.append(document.createTextNode(cfg.weekGrid?.menuLabel || "Caro Week View"));
            weekButton.addEventListener("click", (event) => {
              event.preventDefault();
              event.stopPropagation();
              closeMenu();
              closeSheet();
              openWeekOverlay({
                scope: { type: type.slug, group: group.name, label: group.label },
              });
            });
            weekRow.appendChild(weekButton);
            resourceList.appendChild(weekRow);
          }

          section.appendChild(resourceList);
        }
      }

      columns.appendChild(section);
    }

    if (!model.length) {
      const empty = document.createElement("div");
      empty.className = "onejob-empty";
      empty.textContent = hasGroups
        ? "No bookable resource groups found."
        : "Resource groups are loading. Open this menu again in a moment.";
      columns.appendChild(empty);
    }

    panel.appendChild(columns);
    resources.appendChild(panel);
    content.appendChild(resources);

    const support = document.createElement("div");
    support.className = "onejob-menu-support";
    support.appendChild(
      menuAction({
        label: cfg.stats?.label || "Resource statistics",
        icon: STATS_ICON,
        hint: singleKeys ? "S" : "",
        title: `Open ${cfg.stats?.label || "resource statistics"}`,
        className: "onejob-menu-action-stats onejob-menu-stats-button",
        onSelect: () => openStatsOverlay(),
      }),
    );
    support.appendChild(
      menuAction({
        label: cfg.nav.helpLabel || "Keyboard shortcuts",
        icon: HELP_ICON,
        hint: singleKeys ? "H" : "",
        title: "Keyboard shortcuts and feature guide",
        className: "onejob-menu-action-help",
        onSelect: () => portalHelp?.open(),
      }),
    );
    support.appendChild(
      menuAction({
        label: cfg.nav.notesLabel || "What's new",
        icon: NOTES_ICON,
        title: "Release notes — what changed in each version",
        className: "onejob-menu-action-notes",
        onSelect: () => openReleaseNotes(),
      }),
    );
    support.appendChild(
      menuAction({
        label: cfg.nav.tourLabel || "Feature tour",
        icon: TOUR_ICON,
        title: "Replay the feature tour",
        className: "onejob-menu-action-tour",
        onSelect: () => startFeatureTour(),
      }),
    );
    // The Easter egg sits last, after everything useful.
    support.appendChild(
      menuAction({
        label: cfg.radar?.label || "Where is Paul?",
        icon: RADAR_ICON,
        hint: singleKeys ? SHORTCUTS.radar.key.toUpperCase() : "",
        title: "Find Paul. Good luck.",
        className: "onejob-menu-action-paul",
        onSelect: () => openRadarOverlay(),
      }),
    );
    if (cfg.nav.supportUrl) {
      support.appendChild(
        menuAction({
          label: cfg.nav.supportLabel || "Buy me a coffee",
          icon: COFFEE_ICON,
          title: cfg.nav.supportUrl,
          className: "onejob-menu-action-support",
          onSelect: () => openExternal(cfg.nav.supportUrl),
        }),
      );
    }
    content.appendChild(support);

    return content;
  }

  function focusMenuItem(item, last) {
    const menu = item.querySelector(`#${MENU_ID}`);
    const items = menu ? menuItems(menu) : [];
    if (!items.length) return;
    items[last ? items.length - 1 : 0].focus();
  }

  function menuItems(root) {
    return [...root.querySelectorAll('a[href], button:not([disabled])')].filter(
      (element) => !element.closest("[hidden]") && element.getClientRects().length,
    );
  }

  function onMenuContentKeydown(event, desktop) {
    if (event.key === "Tab") {
      closeMenu();
      closeSheet();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (desktop) {
        const item = document.getElementById(NAV_ID);
        closeMenu();
        item?.querySelector(".onejob-toggle")?.focus();
      } else {
        closeSheet();
        document.getElementById(DOCK_ID)?.focus();
      }
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

    const items = menuItems(event.currentTarget);
    if (!items.length) return;
    const current = items.indexOf(document.activeElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? items.length - 1
          : (Math.max(current, 0) + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
    event.preventDefault();
    event.stopPropagation();
    items[next].focus();
  }

  /**
   * The standalone release-notes page in a new tab. The content script cannot
   * use chrome.tabs, so this is a plain window.open — which is why
   * release-notes.html is in web_accessible_resources.
   */
  function openReleaseNotes() {
    if (!hasExtensionApis) return;
    try {
      window.open(chrome.runtime.getURL("release-notes.html"), "_blank", "noopener");
    } catch {
      /* ignore */
    }
  }

  /** An outside page in a new tab — the support link. */
  function openExternal(url) {
    try {
      window.open(url, "_blank", "noopener");
    } catch {
      /* ignore */
    }
  }

  function menuAction({ label, icon, hint = "", title = "", className = "", onSelect }) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `onejob-menu-action ${className}`.trim();
    button.setAttribute("role", "menuitem");
    if (title) button.title = title;
    button.innerHTML = icon || "";

    const text = document.createElement("span");
    text.className = "onejob-menu-action-label";
    text.textContent = label;
    button.appendChild(text);

    if (hint) {
      const key = document.createElement("span");
      key.className = "onejob-menu-action-hint";
      key.setAttribute("aria-hidden", "true");
      key.textContent = hint;
      button.appendChild(key);
    }

    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      closeSheet();
      onSelect?.();
    });
    return button;
  }

  /* ------------------------------------------------------------------ *
   * Keyboard shortcut
   * ------------------------------------------------------------------ */

  const SHORTCUTS = {
    overview: parseShortcut(cfg.overview?.shortcut || "alt+o"),
    stats: parseShortcut(cfg.stats?.shortcut || "alt+s"),
    week: parseShortcut(cfg.weekGrid?.shortcut || "c"),
    kiosk: parseShortcut(cfg.weekGrid?.horizontalShortcut || "y"),
    today: parseShortcut("t"),
    radar: parseShortcut(cfg.radar?.shortcut || "g"),
  };

  function parseShortcut(value) {
    const parts = String(value)
      .toLowerCase()
      .split("+")
      .map((part) => part.trim())
      .filter(Boolean);
    const key = parts.pop() || "";

    return {
      key,
      code: /^[a-z]$/.test(key)
        ? `Key${key.toUpperCase()}`
        : /^[0-9]$/.test(key)
          ? `Digit${key}`
          : "",
      alt: parts.includes("alt"),
      ctrl: parts.includes("ctrl") || parts.includes("control"),
      meta: parts.includes("meta") || parts.includes("cmd") || parts.includes("command"),
      shift: parts.includes("shift"),
    };
  }

  /** Physical key match: Option+O types "ø" on macOS, but the code stays KeyO. */
  function matchesShortcut(event, combo) {
    if (!combo.key || event.repeat) return false;
    if (event.altKey !== combo.alt || event.ctrlKey !== combo.ctrl) return false;
    if (event.metaKey !== combo.meta || event.shiftKey !== combo.shift) return false;
    return combo.code ? event.code === combo.code : event.key.toLowerCase() === combo.key;
  }

  function shortcutLabel(combo) {
    const parts = [];
    if (combo.ctrl) parts.push("Ctrl");
    if (combo.meta) parts.push("Cmd");
    if (combo.alt) parts.push("Alt");
    if (combo.shift) parts.push("Shift");
    parts.push(combo.key.toUpperCase());
    return parts.join("+");
  }

  function isEditableTarget(target) {
    if (!(target instanceof HTMLElement)) return false;
    return (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable
    );
  }

  /* ------------------------------------------------------------------ *
   * Overlays (pinned overview and resource statistics)
   *
   * Both mount a shared view into a shadow root and use the same shell, so
   * their generic class names cannot collide with the portal's Bootstrap
   * styles. The shell is fixed and full-height; the view scrolls inside it.
   * ------------------------------------------------------------------ */

  const overlayStyles = new Map();
  /** Opens are serialised: the tour can ask for the second screen while the
   *  first one's stylesheet is still loading, and a dropped request would leave
   *  the wrong screen on display. */
  let overlayQueue = Promise.resolve();
  /**
   * Every user-visible close bumps this. An open that was queued, or that was
   * still waiting for its stylesheet, must not resurrect a screen the member or
   * the tour has already dismissed.
   */
  let overlayGeneration = 0;

  /** Cached per file: injected as <style> so the panel never flashes. */
  function loadOverlayStyles(files) {
    return Promise.all(
      files.map((file) => {
        if (!overlayStyles.has(file)) {
          overlayStyles.set(
            file,
            fetch(chrome.runtime.getURL(file))
              .then((response) => (response.ok ? response.text() : ""))
              .catch(() => ""),
          );
        }
        return overlayStyles.get(file);
      }),
    ).then((parts) => parts.join("\n"));
  }

  function openOverlay(options) {
    const generation = overlayGeneration;
    overlayQueue = overlayQueue
      .then(() => (generation === overlayGeneration ? openOverlayNow(options, generation) : null))
      .catch(() => {});
    return overlayQueue;
  }

  async function openOverlayNow({ kind, label, stylesheets, mount, ariaModal = true }, generation) {
    if (!hasExtensionApis) return;
    if (activeOverlay) closeOverlay(false);

    const css = await loadOverlayStyles(stylesheets);
    // Closed (or replaced) while the stylesheet was loading.
    if (generation !== overlayGeneration) return;

    const overlay = document.createElement("div");
    overlay.className = "onejob-overview-overlay";
    overlay.dataset.kind = kind;

    const backdrop = document.createElement("div");
    backdrop.className = "onejob-overview-backdrop";
    backdrop.addEventListener("click", () => closeOverlay());

    const panel = document.createElement("div");
    panel.className = "onejob-overview-panel";
    panel.setAttribute("role", "dialog");
    // The tour card lives outside the panel, so AT must still reach it while
    // the tour is driving the overlay.
    panel.setAttribute("aria-modal", ariaModal ? "true" : "false");
    panel.setAttribute("aria-label", label);

    const host = document.createElement("div");
    host.className = "onejob-overview-host";

    const shadow = host.attachShadow({ mode: "open" });
    const styles = document.createElement("style");
    styles.textContent = css;
    const root = document.createElement("div");
    shadow.append(styles, root);

    panel.appendChild(host);
    overlay.append(backdrop, panel);

    const previousFocus = document.activeElement;
    const previousOverflow = document.documentElement.style.overflow;

    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", onOverlayKeydown, true);
    document.body.appendChild(overlay);

    try {
      activeOverlay = {
        kind,
        overlay,
        panel,
        root,
        previousFocus,
        previousOverflow,
        view: mount(root, {
          variant: "panel",
          onClose: closeOverlay,
          getGlobalShortcutBindings: () => portalShortcutBindings({ includeView: false }),
        }),
      };
    } catch (error) {
      document.removeEventListener("keydown", onOverlayKeydown, true);
      document.documentElement.style.overflow = previousOverflow;
      overlay.remove();
      throw error;
    }
  }

  function openOverviewOverlay(options = {}) {
    if (activeOverlay?.kind === "overview") return;
    const fromTour = options.fromTour === true;
    // The overlay covers the page the tour is pointing at; when the tour asked
    // for it, it is the step's subject instead.
    if (!fromTour) state.tour?.end("overview");
    openOverlay({
      kind: "overview",
      label: "Pinned resources overview",
      stylesheets: ["overview.css"],
      ariaModal: !fromTour,
      mount: (root, viewOptions) => OneJobOverviewView.mount(root, viewOptions),
    });
  }

  function openStatsOverlay(options = {}) {
    if (activeOverlay?.kind === "stats" || !globalThis.OneJobStatsView) return;
    const fromTour = options.fromTour === true;
    if (!fromTour) state.tour?.end("statistics");
    const scope = options.scope || null;
    openOverlay({
      kind: "stats",
      label: scope?.label
        ? `${cfg.stats?.label || "Resource statistics"}: ${scope.label}`
        : cfg.stats?.label || "Resource statistics",
      stylesheets: ["overview.css", "stats.css"],
      ariaModal: !fromTour,
      mount: (root, viewOptions) => globalThis.OneJobStatsView.mount(root, { ...viewOptions, scope }),
    });
  }

  /**
   * The Easter egg: a radar where Paul keeps one step ahead of the members
   * looking for him. Opened from the One Job menu or with `radar.shortcut`.
   */
  function openRadarOverlay() {
    if (activeOverlay?.kind === "radar" || !globalThis.OneJobRadarView) return;
    openOverlay({
      kind: "radar",
      label: cfg.radar?.label || "Where is Paul?",
      stylesheets: ["overview.css", "radar.css"],
      mount: (root, viewOptions) => globalThis.OneJobRadarView.mount(root, viewOptions),
    });
  }

  function openWeekOverlay(options = {}) {
    if (!globalThis.OneJobWeekGridView) return;
    const layout = options.layout === "horizontal" || options.layout === "vertical" ? options.layout : "";
    if (activeOverlay?.kind === "week") {
      if (layout) activeOverlay.view?.setLayoutMode?.(layout);
      return;
    }
    const fromTour = options.fromTour === true;
    const scope = options.scope || null;
    rememberWeekScope(scope);
    if (!fromTour) state.tour?.end("week");
    openOverlay({
      kind: "week",
      label: scope?.label
        ? `${cfg.weekGrid?.label || "Caro Week View"}: ${scope.label}`
        : cfg.weekGrid?.label || "Caro Week View",
      stylesheets: ["overview.css", "weekgrid.css"],
      ariaModal: !fromTour,
      mount: (root, viewOptions) =>
        globalThis.OneJobWeekGridView.mount(root, {
          ...viewOptions,
          scope,
          layout,
          bookingCursor: options.bookingCursor === true,
          onScopeChange: rememberWeekScope,
        }),
    });
  }

  function defaultWeekScope() {
    return calendarScope() || rememberedWeekScope() || fallbackWeekScope();
  }

  /** The scope Caro Week View last showed, so `c`/`y` off the calendar reopen it. */
  const WEEK_SCOPE_KEY = "onejob:week-scope";

  function rememberWeekScope(scope) {
    if (!scope || (!scope.type && !scope.group && !scope.resourceId)) return;
    try {
      sessionStorage.setItem(WEEK_SCOPE_KEY, JSON.stringify(scope));
    } catch {
      /* session storage is a nicety, not a requirement */
    }
  }

  function rememberedWeekScope() {
    let scope = null;
    try {
      scope = JSON.parse(sessionStorage.getItem(WEEK_SCOPE_KEY) || "null");
    } catch {
      scope = null;
    }
    if (!scope || (!scope.type && !scope.group)) return null;
    // A pinned machine can go away; keep its category rather than an empty grid.
    if (scope.resourceId && state.groups?.resources?.length && !findResource(scope.resourceId)) {
      scope = { ...scope, resourceId: "", label: scope.categoryLabel || scope.label };
    }
    return scope;
  }

  /** The `c` fallback before any week view was opened: a pin, else a category. */
  function fallbackWeekScope() {
    const pin = state.pins?.[0];
    if (pin?.id) {
      return {
        type: pin.type || "",
        group: pin.group || "",
        resourceId: pin.id,
        label: pin.name || "Pinned resource",
        categoryLabel: pin.group
          ? G.displayGroupName(pin.group, cfg.nav.stripGroupPrefix)
          : G.typeLabel(pin.type || ""),
      };
    }
    const category = pickerCategoryItems()[0];
    if (category) {
      return {
        type: category.type || "",
        group: category.group || "",
        label: category.label,
        categoryLabel: category.label,
      };
    }
    return null;
  }

  /**
   * The category the calendar on screen shows, for the pins strip's Week view
   * and Statistics links: the bookings type plus the raw `group` query value
   * (it can end with a space). On a pinned single-resource calendar the scope
   * is that one resource, with its category as `categoryLabel`.
   */
  function calendarScope() {
    if (!hasExtensionApis) return null;
    const info = U.parseBookingPath(location.pathname);
    if (!info || info.view !== "calendar" || info.type === "all") return null;
    const pin = dayGridPin();
    if (pin) {
      const name = pin.name || findResource(pin.id)?.name || "";
      const categoryLabel = pin.group
        ? G.displayGroupName(pin.group, cfg.nav.stripGroupPrefix)
        : G.typeLabel(pin.type || info.type);
      return {
        type: pin.type || info.type,
        group: pin.group || "",
        resourceId: pin.id,
        allocation: pin.allocation,
        label: name || "Pinned resource",
        categoryLabel,
      };
    }
    const group = new URLSearchParams(location.search).get("group") || "";
    const label = group
      ? G.displayGroupName(group, cfg.nav.stripGroupPrefix)
      : G.typeLabel(info.type);
    return { type: info.type, group, label, categoryLabel: label };
  }

  function closeOverlay(cancelPending = true) {
    if (cancelPending) overlayGeneration += 1;
    if (!activeOverlay) return;
    const { overlay, previousFocus, previousOverflow, view } = activeOverlay;
    activeOverlay = null;

    document.removeEventListener("keydown", onOverlayKeydown, true);
    document.documentElement.style.overflow = previousOverflow;
    view.destroy();
    overlay.remove();

    if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
  }

  function onOverlayKeydown(event) {
    if (event.key !== "Escape") return;
    if (K.isHelpDialog(event) || activeOverlay?.view?.isHelpOpen?.()) return;
    // The overview's booking dialog is its own modal: the first Escape closes
    // it, the next one closes the overlay.
    if (activeOverlay?.view?.hasOpenModal?.()) return;
    // The view may have something lighter to drop first (the week grid's
    // keyboard slot cursor): only an unconsumed Escape closes the overlay.
    if (activeOverlay?.view?.dismiss?.()) {
      event.stopPropagation();
      return;
    }
    event.stopPropagation();
    closeOverlay();
  }

  /* ------------------------------------------------------------------ *
   * First-run feature tour
   *
   * Pinning is the way in, but the point of the extension is what it opens:
   * the calendar availability grid, the booking overview and the statistics screen. The
   * tour pins one machine, follows it to its calendar (the page change is
   * bridged by a sessionStorage marker), then opens the two overlays and shows
   * the settings that switch all of it on.
   * ------------------------------------------------------------------ */

  /** Where a tour that navigated away resumes, in this tab only. */
  const TOUR_RESUME_KEY = "onejob:tour-resume";
  /** A marker older than this belongs to a visit the member abandoned. */
  const TOUR_RESUME_MS = 30000;

  async function consumeTourRequest() {
    const requested = await storageGet(cfg.storageKeys.tourRequest);
    if (!requested) return false;
    // Consume it, so a replay requested while no portal tab was open runs once.
    await storageSet(cfg.storageKeys.tourRequest, 0);
    return true;
  }

  async function readNotesRequest() {
    if (cfg.releaseNotes?.enabled === false) return null;
    const requested = await storageGet(cfg.storageKeys.notesRequest);
    if (!requested) return null;
    const from = await storageGet(cfg.storageKeys.notesFrom);
    return { at: requested, from: typeof from === "string" ? from : "" };
  }

  function clearNotesRequest() {
    storageSet(cfg.storageKeys.notesRequest, 0);
    storageSet(cfg.storageKeys.notesFrom, "");
  }

  function scheduleWhatsNew() {
    if (!hasExtensionApis || cfg.releaseNotes?.enabled === false) return;
    clearTimeout(state.notesTimer);
    state.notesTimer = setTimeout(() => {
      state.notesTimer = 0;
      maybeShowWhatsNew();
    }, Number(cfg.releaseNotes?.whatsNewDelayMs) || 1600);
  }

  /**
   * The after-update "what's new" dialog, once per update. The marker is only
   * consumed when the dialog really opens: a first visit belongs to the
   * feature tour, so it stays in storage for the next one.
   */
  function maybeShowWhatsNew() {
    if (!state.notesUpdate) return;
    const R = globalThis.OneJobReleaseNotesView;
    const data = globalThis.OneJobReleaseNotes;
    if (!R || !Array.isArray(data?.releases) || !data.releases.length) {
      clearNotesRequest();
      state.notesUpdate = null;
      return;
    }
    // A first visit belongs to the feature tour; the marker stays in storage
    // for the next one. The tour needs the One Job menu, so with it switched
    // off there is no tour to wait for.
    const tourWillRun =
      cfg.onboarding?.enabled &&
      state.settings.navMenu !== false &&
      cfg.nav.enabled &&
      Number(state.settings.onboardingVersion || 0) < (Number(cfg.onboarding?.version) || 1);
    if (tourWillRun || state.tour || state.tourPending || state.tourRequested) return;

    const versions = R.releasesAfter(data.releases, state.notesUpdate.from).slice(
      0,
      Number(cfg.releaseNotes?.maxVersions) || 3,
    );
    const from = state.notesUpdate.from;
    clearNotesRequest();
    state.notesUpdate = null;
    if (!versions.length) return;
    R.openWhatsNew({
      versions,
      fromVersion: from,
      notesUrl: chrome.runtime.getURL("release-notes.html"),
    });
  }

  function scheduleTour() {
    if (!hasExtensionApis || !cfg.onboarding?.enabled || !T) return;
    clearTimeout(state.tourTimer);
    state.tourTimer = setTimeout(() => {
      state.tourTimer = 0;
      maybeStartTour();
    }, Number(cfg.onboarding.delayMs) || 900);
  }

  function writeTourResume(step) {
    try {
      sessionStorage.setItem(
        TOUR_RESUME_KEY,
        JSON.stringify({
          version: Number(cfg.onboarding?.version) || 1,
          step,
          at: Date.now(),
        }),
      );
    } catch {
      /* storage can be unavailable in private modes */
    }
  }

  function readTourResume() {
    let value = null;
    try {
      value = JSON.parse(sessionStorage.getItem(TOUR_RESUME_KEY) || "null");
    } catch {
      value = null;
    }

    const fresh =
      value &&
      value.step &&
      Number(value.version) === (Number(cfg.onboarding?.version) || 1) &&
      Date.now() - Number(value.at || 0) < TOUR_RESUME_MS;
    if (!fresh) clearTourResume();
    return fresh ? value : null;
  }

  function clearTourResume() {
    try {
      sessionStorage.removeItem(TOUR_RESUME_KEY);
    } catch {
      /* ignore */
    }
  }

  function maybeStartTour() {
    if (!hasExtensionApis || !cfg.onboarding?.enabled || !T) return;
    if (state.tour || state.tourStarting) return;

    const version = Number(cfg.onboarding.version) || 1;
    const seen = Number(state.settings.onboardingVersion || 0) >= version;

    // A resumed tour is this visit continuing after the availability step's
    // navigation, so the seen marker is already written and must not stop it.
    const resume = readTourResume();
    const steps = tourSteps(tourGroup());
    const resumeIndex = resume ? steps.findIndex((step) => step.id === resume.step) : -1;
    const resumed = resumeIndex >= 0;
    // A marker for a step this build no longer has is a dead end.
    if (resume && !resumed) clearTourResume();
    if (seen && !state.tourRequested && !resumed) {
      // Nothing is waiting for this page any more.
      state.tourPending = false;
      return;
    }

    if (resumed) {
      // The calendar page has not mounted its heatmap yet; ensureNav retries.
      if (!document.getElementById(DAY_GRID_ID)) {
        state.tourPending = true;
        return;
      }
    } else {
      // The pin step opens the menu, so the tour cannot run without it.
      if (state.settings.navMenu === false || !cfg.nav.enabled) return;
      const nav = document.getElementById(NAV_ID);
      const dock = findDock();
      if (!isVisible(nav) && !isVisible(dock)) {
        // The navigation is not on screen yet; ensureNav retries.
        state.tourPending = true;
        return;
      }
    }

    state.tourPending = false;
    const requested = state.tourRequested;
    state.tourRequested = false;
    clearTourResume();

    // Someone who already pinned a resource found the feature on their own.
    if (!seen && !resumed && !requested && state.pins.length) {
      markTourSeen();
      return;
    }

    state.tourStarting = true;
    markTourSeen();
    state.tourStarting = false;

    state.tour = T.start({
      steps,
      startIndex: resumed ? resumeIndex : 0,
      ignore: [
        `#${NAV_ID}`,
        `#${MENU_ID}`,
        `#${SHEET_ID}`,
        `#${DOCK_ID}`,
        `#${PINS_BAR_ID}`,
        ".onejob-overview-overlay",
        ".onejob-picker",
        ".onejob-keyboard-dialog",
      ].join(", "),
      onEnd: () => {
        state.tour = null;
        state.tourPinId = "";
        // The tour relaxed the panel's aria-modal so its card stayed reachable.
        activeOverlay?.panel?.setAttribute("aria-modal", "true");
      },
    });
  }

  /** The first group with resources, in the order the menu shows them. */
  function tourGroup() {
    if (!state.groups?.resources?.length) return null;

    const list = findNavList();
    const model = G.buildMenuModel(state.groups.groupsBySlug || {}, list ? readNavTypes(list) : [], {
      stripPrefix: cfg.nav.stripGroupPrefix,
      hideEmptyTypes: true,
    });

    for (const type of model) {
      for (const group of type.groups) {
        const resources = resourcesForGroup(type.slug, group.name);
        if (resources.length) {
          return {
            key: groupKey(type.slug, group.name),
            name: group.name,
            label: group.label,
            resource: resources[0],
          };
        }
      }
    }
    return null;
  }

  function tourSteps(group) {
    const steps = [
      {
        id: "intro",
        title: "Find it, compare it, book it",
        body: "Pin a machine, compare a whole week, book a free slot and jump back to your next session. Here's the fast tour.",
        enter: () => {
          closeMenu();
          closeSheet();
        },
        target: () => tourNavTarget(),
        primaryLabel: "Show me",
      },
    ];

    // Pinning is the way in; the availability step then opens that machine's
    // calendar. Keep the pin step even when a pin exists so it adapts to that
    // pin without changing the count across the page change.
    if (group) steps.push(tourPinStep(group));

    if (state.settings.dayGrid !== false) steps.push(tourHeatmapStep());
    if (
      state.settings.weekGrid !== false &&
      globalThis.OneJobWeekGridView &&
      (group || calendarScope() || fallbackWeekScope())
    ) {
      steps.push(tourWeekEntryStep(group), tourWeekStep(), tourKioskStep(), tourKioskViewStep());
    }
    steps.push(
      tourOverviewEntryStep(),
      tourOverviewStep(),
      tourGapStep(),
      tourSettingsStep(),
      tourQuickOpenStep(),
      tourStatsEntryStep(),
      tourStatsStep(),
    );
    return steps;
  }

  /**
   * Pinning is the way in. With nothing pinned the step opens the menu and
   * waits for a pin; with a pin already in place it points at that chip, so a
   * replay never asks the member to pin a second time (and never lands on a
   * pin button that would unpin the machine they already have).
   */
  function tourPinStep(group) {
    const pinned = () => Boolean(tourPin());
    return {
      id: "pin",
      title: () => (pinned() ? "Your pinned machine" : "Pin the machine you book most"),
      body: () =>
        pinned()
          ? `You already have ${tourPin().name || "a machine"} pinned. The tour carries on with its calendar, where the availability grid lives.`
          : "Press the pin icon at the right of a machine's row. The tour carries on with that machine's calendar, where the availability grid lives.",
      enter: () => {
        if (pinned()) {
          closeMenu();
          closeSheet();
          return;
        }
        // Re-open the group if it was collapsed between the steps.
        state.expandedGroups.add(group.key);
        state.resourcesMenuOpen = true;
        openTourMenu();
      },
      target: () => (pinned() ? tourPinChip() || tourNavTarget() : tourResourcePin(group)),
      // Nothing to see on the calendar until something is pinned.
      blocked: () => !pinned(),
      primaryLabel: () => (pinned() ? "" : "Pin one to continue"),
    };
  }

  /**
   * The availability grid lives on the pinned resource's calendar, so this step either
   * navigates there (and the tour resumes on the next page) or, once the page
   * has it, simply points at the grid.
   */
  function tourHeatmapStep() {
    return {
      id: "heatmap",
      title: "When is it free?",
      body: heatmapBody,
      enter: () => {
        closeMenu();
        closeSheet();
      },
      target: () => document.getElementById(DAY_GRID_ID) || tourPinChip() || tourNavTarget(),
      primaryLabel: () => (dayGridMounted() || !tourPin() ? "" : "Open the calendar"),
      onPrimary: (tour) => {
        const pin = dayGridMounted() ? null : tourPin();
        if (!pin) {
          tour.next();
          return;
        }
        // The marker is what lets the next page pick the tour up again.
        writeTourResume("heatmap");
        rememberPinnedResource(pin);
        location.assign(tourPinHref(pin));
      },
    };
  }

  function tourWeekEntryStep(group) {
    return {
      id: "week-entry",
      title: "Compare a whole category",
      body: () =>
        `Caro Week View puts every resource in a category side by side. Find it in the One Job menu; ${
          state.settings.singleKeyShortcuts === false
            ? "turn on Single-key shortcuts to use C from anywhere."
            : `${shortcutLabel(SHORTCUTS.week)} opens it from anywhere.`
        } Next opens a category view.`,
      enter: () => openTourMenu(),
      target: () =>
        tourMenuRoot()?.querySelector(".onejob-menu-action-week") || tourNavTarget(),
      primaryLabel: "Open it",
    };
  }

  function tourWeekStep() {
    return {
      id: "week-view",
      title: "Book from the week grid",
      body: () =>
        `Compare every machine by day; switch scope between pinned machines, categories and My bookings, switch Day/Week, or switch between Caro and Yannik Kiosk for a vertical or horizontal time axis. Your bookings are green, reservations hatched and Luma events tint the day. Click free time to book or your booking to cancel. ${
          state.settings.singleKeyShortcuts === false
            ? "Turn on Single-key shortcuts to use B to aim a slot and T to return to today."
            : "B aims a slot; arrows move, +/- resize it (Shift steps by an hour), Enter books, and T returns to today."
        }`,
      enter: () => {
        closeMenu();
        closeSheet();
        openWeekOverlay({ scope: tourWeekScope(), fromTour: true });
      },
      leave: () => closeOverlay(),
      target: () => tourOverlayQuery(".wg-scroll") || tourOverlayQuery(".page-header"),
      missingMs: 10000,
    };
  }

  /**
   * The week view has two layouts; the previous step showed Caro, so this one
   * points at the switch. Next flips the open view to Yannik Kiosk.
   */
  function tourKioskStep() {
    const horizontal = () => tourOverlayQuery('[data-layout-mode="horizontal"]');
    return {
      id: "kiosk",
      title: "Turn the week on its side",
      body: () =>
        `Yannik Kiosk View is the same week grid with time running left to right: days and machines stack down the page, which suits a wide screen. ${
          state.settings.singleKeyShortcuts === false
            ? "Switch layouts with this button, or turn on Single-key shortcuts to use the key anywhere."
            : `Press ${shortcutLabel(SHORTCUTS.kiosk)} to switch layouts, here or anywhere.`
        } Next switches this view.`,
      enter: () => {
        closeMenu();
        closeSheet();
        if (!activeOverlay?.view?.setLayoutMode) openWeekOverlay({ scope: tourWeekScope(), fromTour: true });
        // Step back to Caro first, so the switch in this step's target really
        // changes the view and does not look like a no-op.
        activeOverlay?.view?.setLayoutMode?.("vertical");
      },
      target: () => horizontal() || tourOverlayQuery(".wg-scroll") || tourOverlayQuery(".page-header"),
      primaryLabel: "Switch to Yannik",
      onPrimary: (tour) => {
        activeOverlay?.view?.setLayoutMode?.("horizontal");
        tour.next();
      },
      missingMs: 10000,
    };
  }

  /** The switched view, so the member sees what the last step described. */
  function tourKioskViewStep() {
    const horizontal = () => tourOverlayQuery('[data-layout-mode="horizontal"]');
    return {
      id: "kiosk-view",
      title: "Yannik Kiosk View",
      body: () =>
        `Days run down the page and time runs left to right, with the same booking tools as Caro. The layout you pick here is remembered for next time. ${
          state.settings.singleKeyShortcuts === false
            ? `Turn on Single-key shortcuts to use ${shortcutLabel(SHORTCUTS.week)} for Caro and ${shortcutLabel(SHORTCUTS.kiosk)} for Yannik.`
            : `${shortcutLabel(SHORTCUTS.week)} opens Caro and ${shortcutLabel(SHORTCUTS.kiosk)} opens Yannik from anywhere.`
        }`,
      enter: () => activeOverlay?.view?.setLayoutMode?.("horizontal"),
      // Back returns to the Caro step's view; leaving for good closes it.
      leave: (reason) => {
        if (reason === "back") activeOverlay?.view?.setLayoutMode?.("vertical");
        else closeOverlay();
      },
      target: () => horizontal() || tourOverlayQuery(".wg-scroll") || tourOverlayQuery(".page-header"),
      missingMs: 10000,
    };
  }

  function heatmapBody() {
    if (dayGridMounted()) {
      return "This is the 28-day availability grid: blank time is free and the exact busy blocks are drawn at their real times. The line above names the next free slot. A black strip marks a Luma event, green is your booking and orange hatching a workshop reservation. Click a day to open its week.";
    }
    const pin = tourPin();
    if (pin) {
      return `Next stop: ${pin.name || "the pin"}'s calendar, where an availability grid under the strip shows exact busy and free times for the next 28 days.`;
    }
    return "Pin a machine and its calendar gets an availability grid under the strip: exact busy and free times for the next 28 days.";
  }

  function dayGridMounted() {
    return Boolean(document.getElementById(DAY_GRID_ID));
  }

  /**
   * The next step opens an overlay that covers the window, so the member first
   * sees the button that opens it — otherwise the screen takeover is a
   * surprise. The primary action names what it will do.
   */
  function tourOverviewEntryStep() {
    return {
      id: "overview-entry",
      title: "Booking Overview is in One Job",
      body: "The One Job menu opens the overview — a screen that covers the window the way the portal's own dialogs do, and closes with Escape or its ×. Next opens it so you can look around.",
      enter: () => {
        closeSheet();
        openTourMenu();
      },
      target: () => tourMenuRoot()?.querySelector(".onejob-menu-action-overview") || tourNavTarget(),
      primaryLabel: "Open it",
    };
  }

  function tourOverviewStep() {
    return {
      id: "overview",
      title: "Every pin, two weeks ahead",
      body: () => `One card per pinned machine with its next 14 days of bookings, your own bookings above them and workshops marked Reserved. Turn on Luma events in overview to add the space calendar here too. ${state.settings.singleKeyShortcuts === false ? "Alt+O" : "O"} opens it from anywhere.`,
      enter: () => {
        closeMenu();
        closeSheet();
        openOverviewOverlay({ fromTour: true });
      },
      // The next step points at a row inside this same overlay, so advancing
      // keeps it open; Skip, Escape and Back still close it.
      leave: (reason) => {
        if (reason !== "next") closeOverlay();
      },
      // The overview mounts into a shadow root, so the target has to be read
      // from there; the header is up as soon as the panel is.
      target: () =>
        tourOverlayQuery(".cards .card") ||
        tourOverlayQuery(".my-bookings .card") ||
        tourOverlayQuery(".page-header"),
      missingMs: 4000,
    };
  }

  /**
   * The book-a-gap buttons only exist where a free slot does, and they stay
   * invisible until the row is hovered. The step rings a real one when the
   * member's pins have one (overview.css reveals the button that carries the
   * tour ring), and falls back to a booking row when nothing is free.
   */
  function tourGapStep() {
    return {
      id: "gap",
      title: "Book the gap beside a booking",
      body: "Hover a row and a + appears on each side the machine is free: the left one books a slot that ends when this booking starts, the right one a slot that starts when it ends. The dialog shows the exact times, duration and price before checkout. Your own rows carry a × to cancel with the portal's reason and any quoted fee.",
      enter: () => {
        closeMenu();
        closeSheet();
        openOverviewOverlay({ fromTour: true });
      },
      leave: () => closeOverlay(),
      target: () =>
        tourOverlayQuery(".booking-gap.gap-after:not(:disabled)") ||
        tourOverlayQuery(".booking-gap.gap-before:not(:disabled)") ||
        tourOverlayQuery(".cards .booking") ||
        tourOverlayQuery(".page-header"),
      missingMs: 10000,
    };
  }

  function tourSettingsStep() {
    return {
      id: "settings",
      title: "Your settings live in the toolbar",
      body: "These switches show their current state. The extension's toolbar icon opens the popup that changes them, and its tour row replays this tour.",
      enter: () => {
        closeMenu();
        closeSheet();
      },
      centered: true,
      render: (container) => renderTourSettings(container),
    };
  }

  function tourQuickOpenStep() {
    return {
      id: "quick-open",
      title: "Jump anywhere with P",
      body: () =>
        state.settings.singleKeyShortcuts === false
          ? "Use the button below to preview Quick Pick Resource. Turn on Single-key shortcuts in the toolbar popup to use P for the picker and H for help; Alt+O and Alt+S still work while it is off. Search pinned resources, categories, pages, the two week layouts, What's new or Help; use the arrows to browse, Enter to open, Ctrl/⌘+Enter to pin or unpin the highlighted resource, or click the Pin/Unpin button in the footer. Press Escape to return to this tour."
          : "Press P while you're not typing, or try Quick Pick Resource below. Search pinned resources, categories, pages, the two week layouts, What's new or Help; use the arrows to browse, Enter to open, Ctrl/⌘+Enter to pin or unpin the highlighted resource, or click the Pin/Unpin button in the footer. Press Escape to return to this tour. H or ? opens the shortcut list and feature guide.",
      enter: () => {
        closeMenu();
        closeSheet();
      },
      centered: true,
      render: (container) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "onejob-tour-picker-demo";
        button.textContent = "Show the quick picker";
        button.addEventListener("click", () => openResourcePicker());
        container.appendChild(button);
      },
    };
  }

  /**
   * Same heads-up as the overview: the statistics screen covers the window, so
   * the tour points at the menu row that opens it before the next step does.
   */
  function tourStatsEntryStep() {
    return {
      id: "stats-entry",
      title: "Resource statistics lives in the menu",
      body: () => `The One Job menu includes ${cfg.stats?.label || "Resource statistics"} — ${state.settings.singleKeyShortcuts === false ? "Alt+S" : "S"} opens it from anywhere. It covers the window like the overview did. Next opens it so you can look around.`,
      enter: () => {
        closeMenu();
        closeSheet();
        openTourMenu();
      },
      leave: () => {
        closeMenu();
        closeSheet();
      },
      target: () => tourMenuRoot()?.querySelector(".onejob-menu-stats-button") || null,
      primaryLabel: "Open it",
    };
  }

  function tourStatsStep() {
    return {
      id: "statistics",
      title: "A year of bookings at a glance",
      body: "The busiest days, the weekday and time-of-day patterns, and every resource ranked by booked hours. Switch between 4 weeks, 3 months and 12 months. Each group's list has a Statistics row that scopes this to that group.",
      enter: () => {
        closeMenu();
        closeSheet();
        openStatsOverlay({ fromTour: true });
      },
      // The tour ends on the calendar it started the detour from, so the screen
      // it opened closes again — whether by Got it, Back or Skip.
      leave: () => closeOverlay(),
      target: () => tourOverlayQuery(".stats-heatmap") || tourOverlayQuery(".stats-tiles"),
      missingMs: 10000,
    };
  }

  /** The settings the popup shows, with the state the portal is running with. */
  function renderTourSettings(container) {
    const list = document.createElement("ul");
    list.className = "onejob-tour-settings";

    for (const row of cfg.onboarding?.settings || []) {
      const item = document.createElement("li");
      item.className = "onejob-tour-setting";

      const label = document.createElement("span");
      label.className = "onejob-tour-setting-label";
      label.textContent = row.label;

      const on = state.settings[row.key] !== false;
      const value = document.createElement("span");
      value.className = `onejob-tour-setting-state ${on ? "is-on" : "is-off"}`;
      value.textContent = on ? "On" : "Off";

      item.append(label, value);
      list.appendChild(item);
    }

    container.appendChild(list);
  }

  /** A selector inside the open overlay's shadow root, if that screen is up. */
  function tourOverlayQuery(selector) {
    return activeOverlay?.root?.querySelector(selector) || null;
  }

  /** Whichever of the two entry points the current width actually shows. */
  function tourNavTarget() {
    const nav = document.getElementById(NAV_ID);
    if (isVisible(nav)) return nav;
    const dock = document.getElementById(DOCK_ID);
    return isVisible(dock) ? dock : nav || dock;
  }

  /** The open menu, or the open bottom sheet on narrow windows. */
  function tourMenuRoot() {
    const menu = document.getElementById(MENU_ID);
    if (menu && menu.classList.contains("show") && isVisible(menu)) return menu;
    return isSheetOpen() ? document.getElementById(SHEET_ID) : null;
  }

  function tourResourcePin(group) {
    const id = String(group.resource.id);
    for (const row of tourMenuRoot()?.querySelectorAll(".onejob-resource-row") || []) {
      if (row.dataset.resourceId !== id) continue;
      return row.querySelector(".onejob-pin-button");
    }
    return null;
  }

  function tourPinChip() {
    return (
      document.querySelector(`#${PINS_BAR_ID} .onejob-pin-chip.is-active`) ||
      document.querySelector(`#${PINS_BAR_ID} .onejob-pin-chip`)
    );
  }

  /** The pin the availability step opens: the one pinned during the tour first. */
  function tourPin() {
    const justPinned = state.tourPinId
      ? state.pins.find((pin) => pin.id === state.tourPinId)
      : null;
    if (justPinned) return justPinned;
    if (!state.pins.length) return null;
    const active = currentPinnedId();
    return state.pins.find((pin) => pin.id === active) || state.pins[0];
  }

  /** Show the pinned machine's whole category in the week-view tour step. */
  function tourWeekScope() {
    const pin = tourPin();
    const resource = pin ? findResource(pin.id) : null;
    if (pin) {
      const type = pin.type || resource?.type || "";
      const group = pin.group || resource?.group || "";
      const label =
        G.displayGroupName(group, cfg.nav.stripGroupPrefix) ||
        G.typeLabel(type) ||
        pin.name ||
        "Resources";
      return { type, group, label, categoryLabel: label };
    }

    const scope = calendarScope() || rememberedWeekScope() || fallbackWeekScope();
    if (!scope || (!scope.type && !scope.group)) return null;
    if (!scope.resourceId) return scope;
    const label = scope.categoryLabel || scope.label;
    return { ...scope, resourceId: "", label, categoryLabel: label };
  }

  /** The pin's single-resource calendar, built the way its chip's link is. */
  function tourPinHref(pin) {
    const resource = findResource(pin.id);
    const info = U.parseBookingPath(location.pathname);
    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const { start, end } = U.currentRange(location.search);
    return U.bookingHref({
      webAddress,
      type: pin.type || resource?.type || info?.type || "all",
      view: cfg.defaultView,
      group: pin.group || resource?.group || "",
      resource: pin.id,
      start,
      end,
    });
  }

  function openTourMenu() {
    const item = document.getElementById(NAV_ID);
    const menu = item?.querySelector(`#${MENU_ID}`);
    // Below 1200px the portal hides the navbar; the menu is still in the DOM.
    if (item && menu && isVisible(item)) {
      fillMenu(item);
      if (!menu.classList.contains("show")) toggleMenu(item);
      return;
    }
    if (isVisible(findDock())) openSheet();
  }

  function isVisible(element) {
    if (!element || !element.getClientRects().length) return false;
    return getComputedStyle(element).visibility !== "hidden";
  }

  /**
   * Recorded when the tour is *shown*, not when it ends: clicking a resource
   * name mid-tour navigates away, and that is exactly the habit the tour is
   * about, so it must not make the tour restart on every page. The popup's
   * replay button is the way back in.
   */
  function markTourSeen() {
    const version = Number(cfg.onboarding?.version) || 1;
    if (Number(state.settings.onboardingVersion || 0) >= version) return;
    state.settings = { ...state.settings, onboardingVersion: version };
    writeCachedSettings(state.settings);
    storageSet(cfg.storageKeys.settings, state.settings);
  }

  /**
   * The pins strip: one chip per pinned resource, at the top of the page below
   * the portal's navigation. It is always there, so a pinned resource is one
   * click away without opening the menu. When a pin is the only resource on
   * screen, the strip also carries the way back to its group's calendar.
   */
  function ensurePinsBar() {
    const pins = state.pins.filter((pin) => pin && pin.id);
    const pinnedId = currentPinnedId();
    const scope = calendarScope();
    if (!pins.length && !pinnedId && !scope) {
      document.getElementById(PINS_BAR_WRAP_ID)?.remove();
      return;
    }

    const main = document.querySelector("main");
    if (!main) return;

    let wrap = document.getElementById(PINS_BAR_WRAP_ID);
    let bar = document.getElementById(PINS_BAR_ID);
    if (!wrap || !bar) {
      wrap?.remove();
      wrap = document.createElement("div");
      wrap.id = PINS_BAR_WRAP_ID;
      wrap.className = "container";
      bar = document.createElement("nav");
      bar.id = PINS_BAR_ID;
      bar.className = "onejob-pins-bar";
      bar.setAttribute("aria-label", "Pinned resources");
      wrap.appendChild(bar);
    }
    // Match the width of the portal's content container.
    mountStrip(wrap, main);
    updateCalendarScopeHeading(wrap, scope);

    const key = pinsBarKey(pins, scope);
    if (bar.dataset.key !== key) {
      bar.dataset.key = key;
      bar.replaceChildren(...renderPinsBar(pins, scope));
    }
    syncScopePinButton(wrap, scope);
  }

  /**
   * The pin toggle in the resource scope heading. On a single-resource
   * calendar it pins or unpins that resource right where the member is
   * looking; the strip below only ever showed the pins that already exist.
   */
  function syncScopePinButton(wrap, scope) {
    const resource = scope?.resourceId ? scopeResource(scope) : null;
    const host = wrap.querySelector(".onejob-calendar-scope-copy");
    let button = wrap.querySelector(".onejob-scope-pin");
    if (!resource) {
      button?.remove();
      return;
    }
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      button.className = "onejob-scope-pin";
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const current = calendarScope();
        const target = current?.resourceId ? scopeResource(current) : null;
        if (target) togglePin(target);
      });
      host?.appendChild(button);
    }
    const pinned = state.pins.some((pin) => pin.id === String(resource.id));
    const name = resource.name || resource.id;
    button.classList.toggle("is-pinned", pinned);
    button.title = pinned ? "Unpin resource" : "Pin resource";
    button.setAttribute("aria-label", `${pinned ? "Unpin" : "Pin"} ${name}`);
    button.setAttribute("aria-pressed", String(pinned));
    const key = `${resource.id}|${name}|${pinned}`;
    if (button.dataset.key === key) return;
    button.dataset.key = key;
    const label = document.createElement("span");
    label.className = "onejob-scope-pin-label";
    label.textContent = pinned ? "Pinned" : "Pin";
    button.innerHTML = pinned ? PIN_FILLED_ICON : PIN_ICON;
    button.appendChild(label);
  }

  /** The pin-shaped resource of a single-resource scope. */
  function scopeResource(scope) {
    const resource = findResource(scope.resourceId);
    return {
      id: String(scope.resourceId),
      name: scope.label || resource?.name || "",
      group: scope.group || resource?.group || "",
      type: scope.type || resource?.type || "",
    };
  }

  function updateCalendarScopeHeading(wrap, scope) {
    let heading = wrap.querySelector(".onejob-calendar-scope-heading");
    if (!scope) {
      heading?.remove();
      return;
    }

    if (!heading) {
      heading = document.createElement("header");
      heading.className = "onejob-calendar-scope-heading";
      const copyWrap = document.createElement("div");
      copyWrap.className = "onejob-calendar-scope-copy";
      const kicker = document.createElement("span");
      kicker.className = "onejob-calendar-scope-kicker";
      const title = document.createElement(document.querySelector("main h1") ? "h2" : "h1");
      title.className = "onejob-calendar-scope-title";
      const detail = document.createElement("p");
      detail.className = "onejob-calendar-scope-detail";
      const links = document.createElement("nav");
      links.className = "onejob-calendar-scope-links";
      links.setAttribute("aria-label", "Useful links");
      links.hidden = true;
      copyWrap.append(kicker, title, detail, links);
      const image = document.createElement("img");
      image.className = "onejob-calendar-scope-image";
      image.alt = "";
      image.width = 176;
      image.height = 176;
      image.decoding = "async";
      image.hidden = true;
      image.addEventListener("error", () => {
        image.dataset.failedUrl = image.getAttribute("src") || "";
        image.hidden = true;
      });
      heading.append(copyWrap, image);
      wrap.prepend(heading);
    }

    const copy = calendarScopeHeading(scope);
    const kicker = heading.querySelector(".onejob-calendar-scope-kicker");
    const title = heading.querySelector(".onejob-calendar-scope-title");
    const detail = heading.querySelector(".onejob-calendar-scope-detail");
    if (kicker.textContent !== copy.kicker) kicker.textContent = copy.kicker;
    if (title.textContent !== copy.title) title.textContent = copy.title;
    if (detail.textContent !== copy.detail) detail.textContent = copy.detail;
    detail.hidden = !copy.detail;

    const resource = scope.resourceId ? findResource(scope.resourceId) : null;
    const linkScope = resource
      ? { ...scope, type: scope.type || resource.type, group: resource.group || scope.group }
      : scope;
    const usefulLinks = G.usefulLinksForScope(linkScope);
    const links = heading.querySelector(".onejob-calendar-scope-links");
    const linksKey = JSON.stringify(usefulLinks);
    if (links.dataset.key !== linksKey) {
      links.dataset.key = linksKey;
      links.replaceChildren(
        ...usefulLinks.map((item) => {
          const link = document.createElement("a");
          link.href = item.url;
          link.target = "_blank";
          link.rel = "noopener";
          link.textContent = `${item.label} ↗`;
          return link;
        }),
      );
    }
    links.hidden = !usefulLinks.length;

    const image = heading.querySelector(".onejob-calendar-scope-image");
    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const imageUrl = scope.resourceId
      ? U.resourceImageUrl(resource, webAddress, { width: 176, height: 176 })
      : "";
    if (!imageUrl) {
      image.hidden = true;
      image.removeAttribute("src");
      delete image.dataset.failedUrl;
    } else {
      if (image.getAttribute("src") !== imageUrl) image.src = imageUrl;
      image.hidden = image.dataset.failedUrl === imageUrl;
    }
  }

  function calendarScopeHeading(scope) {
    const type = scope.type ? G.typeLabel(scope.type) : "Resources";
    const category = scope.group
      ? G.displayGroupName(scope.group, cfg.nav.stripGroupPrefix)
      : "";

    if (scope.resourceId) {
      const resource = findResource(scope.resourceId);
      const allocation = Math.floor(Number(scope.allocation ?? resource?.allocation));
      const detail = [category, type];
      if (allocation > 1) detail.push(`${allocation} bookable units`);
      return {
        kicker: "Resource",
        title: scope.label || "Pinned resource",
        detail: detail
          .filter((value, index, values) => value && values.indexOf(value) === index)
          .join(" · "),
      };
    }
    if (scope.group) {
      const detail =
        category && category.toLowerCase() !== type.toLowerCase()
          ? type
          : "All bookable resources";
      return {
        kicker: "Category",
        title: category || scope.label || type,
        detail,
      };
    }
    return { kicker: "Resource type", title: type, detail: "All bookable resources" };
  }

  /**
   * Personal pages (`/user/dashboard/*`) lay `<main>` out as a flex row — a
   * 200px left menu next to the content — so a child of it becomes a column of
   * its own and the page reflows around the strip. Where `<main>` is a flex or
   * grid container, the strip goes just above it instead. `after` keeps a
   * second strip (the day grid) below the one it belongs under.
   */
  function mountStrip(wrap, main, after) {
    const display = getComputedStyle(main).display;
    const rowLayout = display.includes("flex") || display.includes("grid");
    const host = rowLayout && main.parentElement ? main.parentElement : main;
    const anchor = after && after.parentElement === host ? after : null;

    if (anchor) {
      if (wrap.parentElement !== host || wrap.previousElementSibling !== anchor) anchor.after(wrap);
      return;
    }
    if (rowLayout) {
      if (wrap.parentElement !== host || wrap.nextElementSibling !== main) host.insertBefore(wrap, main);
      return;
    }
    if (wrap.parentElement !== main || main.firstElementChild !== wrap) main.prepend(wrap);
  }

  /**
   * Everything the strip's links depend on. Rebuilding it on every ensure pass
   * would fight the MutationObserver that schedules those passes.
   */
  function pinsBarKey(pins, scope = calendarScope()) {
    return [
      pins.map((pin) => `${pin.id}:${pin.name}`).join(","),
      state.groupsVersion,
      currentPinnedId(),
      location.search,
      state.settings.weekGrid,
      scope?.label || "",
    ].join("|");
  }

  function renderPinsBar(pins, scope = calendarScope()) {
    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const view = cfg.defaultView;
    const { start, end } = U.currentRange(location.search);
    const current = U.parseBookingPath(location.pathname);
    const pinnedId = currentPinnedId();

    const nodes = [];
    if (pins.length) {
      const label = document.createElement("span");
      label.className = "onejob-pins-bar-label";
      label.textContent = "Pinned";
      nodes.push(label);
    }

    for (const pin of pins) {
      const resource = findResource(pin.id);
      const type = pin.type || resource?.type || current?.type || "all";
      const group = pin.group || resource?.group || "";
      const name = pin.name || resource?.name || `Resource ${pin.id}`;

      const chip = document.createElement("div");
      chip.className = `onejob-pin-chip${pinnedId === pin.id ? " is-active" : ""}`;

      const link = document.createElement("a");
      link.className = "onejob-pin-chip-link";
      link.href = U.bookingHref({ webAddress, type, view, group, resource: pin.id, start, end });
      link.textContent = name;
      link.title = name;
      link.addEventListener("click", () => {
        rememberPinnedResource({ id: pin.id, name, group, type });
        // Clicking the chip on the pin or heatmap step is the same move as that
        // step's button, so the tour picks up on the calendar either way.
        if (state.tour?.id === "pin" || state.tour?.id === "heatmap") {
          writeTourResume("heatmap");
        }
      });
      chip.appendChild(link);

      const unpin = document.createElement("button");
      unpin.type = "button";
      unpin.className = "onejob-pin-button is-pinned";
      unpin.title = "Unpin resource";
      unpin.setAttribute("aria-label", `Unpin ${name}`);
      unpin.setAttribute("aria-pressed", "true");
      unpin.innerHTML = PIN_FILLED_ICON;
      unpin.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        togglePin({ id: pin.id, name, group, type });
      });
      chip.appendChild(unpin);

      nodes.push(chip);
    }

    const actions = barActions(Boolean(pinnedId), scope);
    if (actions) nodes.push(actions);
    return nodes;
  }

  /**
   * The links at the right end of the strip: the way out of a single-resource
   * view, then the week view and the statistics of the category on screen.
   * They live here, not in the portal's toolbar, which re-renders badly when
   * anything is injected into it.
   */
  function barActions(pinned, scope = calendarScope()) {
    const links = [];
    if (pinned) links.push(showAllLink());

    const action = (label, title, onClick) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "onejob-pins-action";
      button.textContent = label;
      button.title = title;
      button.addEventListener("click", (event) => {
        event.preventDefault();
        onClick();
      });
      links.push(button);
    };

    if (scope && state.settings.weekGrid !== false && globalThis.OneJobWeekGridView) {
      const label = cfg.weekGrid?.buttonLabel || "Caro Week View";
      action(
        label,
        scope.resourceId
          ? `${label}: ${scope.label}, with the other machines one click away`
          : `${label}: all of ${scope.label} side by side`,
        () => openWeekOverlay({ scope }),
      );
    }
    if (scope && globalThis.OneJobStatsView) {
      action("Statistics", `Statistics for ${scope.categoryLabel}`, () =>
        openStatsOverlay({
          scope: { type: scope.type, group: scope.group, label: scope.categoryLabel },
        }),
      );
    }
    if (portalHelp?.button) {
      portalHelp.button.classList.add("onejob-pins-action");
      links.push(portalHelp.button);
    }

    if (!links.length) return null;
    const wrap = document.createElement("div");
    wrap.className = "onejob-pins-actions";
    wrap.append(...links);
    return wrap;
  }

  /**
   * The way out of the single-resource view, at the end of the strip.
   */
  function showAllLink() {
    const info = U.parseBookingPath(location.pathname);
    const session = readPinnedSession();
    const resource = session?.id ? findResource(session.id) : null;
    const type = info?.type || session?.type || resource?.type || "all";
    const group = pinnedGroup(session);

    const link = document.createElement("a");
    link.className = "onejob-pins-show-all";
    link.href = showAllHref();
    link.textContent = group
      ? `Show all ${G.displayGroupName(group, cfg.nav.stripGroupPrefix)}`
      : `Show all ${G.typeLabel(type).toLowerCase()}`;
    link.addEventListener("click", () => clearPinnedResource());
    return link;
  }

  /* ------------------------------------------------------------------ *
   * Availability grid (single-resource calendar)
   *
   * A continuous 06:00–24:00 grid under the pins: the next 28 days across, with
   * bookings and reservations drawn at their exact times. It
   * only exists while a pin is the only resource on screen, because the
   * booking feed returns every resource and there is no per-resource filter.
   * ------------------------------------------------------------------ */

  function ensureDayGrid() {
    const pin = state.settings.dayGrid === false ? null : dayGridPin();
    const existing = document.getElementById(DAY_GRID_WRAP_ID);
    if (!pin) {
      existing?.remove();
      return;
    }

    const main = document.querySelector("main");
    if (!main) return;

    let wrap = existing;
    let grid = document.getElementById(DAY_GRID_ID);
    if (!wrap || !grid) {
      wrap?.remove();
      wrap = document.createElement("div");
      wrap.id = DAY_GRID_WRAP_ID;
      wrap.className = "container";
      grid = document.createElement("section");
      grid.id = DAY_GRID_ID;
      grid.className = "onejob-daygrid";
      grid.setAttribute("aria-label", "Booked and free time by day");
      grid.addEventListener("click", onDayGridClick);
      wrap.appendChild(grid);
    }

    mountStrip(wrap, main, document.getElementById(PINS_BAR_WRAP_ID));
    // Capacity comes from the published resource list. The list is optional
    // for the menu, so a pinned multi-unit resource fetches it lazily here;
    // without it the grid conservatively treats the resource as one unit.
    const resourceDetails = findResource(pin.id);
    if (
      !Number.isFinite(Number(resourceDetails?.allocation)) &&
      Date.now() - state.dayGrid.resourcesRequestedAt > 60000
    ) {
      state.dayGrid.resourcesRequestedAt = Date.now();
      refreshGroups();
    }
    loadDayGrid(pin);
    loadDayGridLuma();
    loadDayGridMine(pin);
    loadDayGridReserved(pin);

    const key = dayGridKey(pin);
    if (grid.dataset.key === key) return;
    grid.dataset.key = key;
    renderDayGrid(grid, pin);
  }

  /** The pinned resource, but only while its calendar is the page on screen. */
  function dayGridPin() {
    if (!hasExtensionApis || !S || !O) return null;
    const info = U.parseBookingPath(location.pathname);
    if (!info || info.view !== "calendar") return null;
    const id = currentPinnedId();
    if (!id) return null;

    const session = readPinnedSession();
    const resource = findResource(id);
    return {
      id,
      name: session?.name || resource?.name || "",
      group: session?.group || resource?.group || "",
      type: session?.type || resource?.type || info.type,
      allocation: resource?.allocation,
    };
  }

  function dayGridWindow() {
    const config = cfg.dayGrid || {};
    return S.dayGridRange({ daysBack: config.daysBack, daysAhead: config.daysAhead });
  }

  function visibleWeekKey() {
    const { start } = U.currentRange(location.search);
    const date = start ? new Date(start) : new Date();
    if (Number.isNaN(date.getTime())) return "";
    return S.dayKey(S.dayGridRange({ now: date }).current);
  }

  /**
   * The grid is rebuilt only when this changes: the MutationObserver schedules
   * an ensure pass for every DOM mutation, so rendering unconditionally loops.
   */
  function dayGridKey(pin) {
    const { start } = dayGridWindow();
    return [
      pin.id,
      S.dayKey(start),
      state.dayGrid.revision,
      state.groupsVersion,
      visibleWeekKey(),
    ].join("|");
  }

  function loadDayGrid(pin) {
    if (!S || !O) return;
    const { start, end } = dayGridWindow();
    const key = `${pin.id}|${start.getTime()}|${end.getTime()}`;

    if (state.dayGrid.key === key) {
      const retry = state.dayGrid.status === "error" && Date.now() - state.dayGrid.attemptedAt > 60000;
      if (!retry) return;
    }

    state.dayGrid.key = key;
    state.dayGrid.status = "loading";
    state.dayGrid.attemptedAt = Date.now();
    state.dayGrid.error = false;
    // A different resource or window must not show the previous grid's data.
    state.dayGrid.records = [];
    state.dayGrid.eventBlocks = [];
    state.dayGrid.revision += 1;

    const token = readAccessToken();
    if (!token) {
      failDayGrid(key);
      return;
    }

    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const params = new URLSearchParams({
      start: O.toPortalIso(start),
      end: O.toPortalIso(end),
      showAll: "",
      // Without this the feed carries no `event: true` records, so a workshop
      // the events endpoint does not echo never reaches the day grid.
      includeEventBlocks: "true",
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), cfg.api.timeoutMs);

    fetch(`${U.apiBaseUrl(webAddress)}/en/bookings/fullCalendarBookings?${params.toString()}`, {
      method: "GET",
      credentials: "omit",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "x-nx-app-name": "portal",
        "X-Use-Timezone": "true",
      },
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (state.dayGrid.key !== key) return;
        // A linked booking repeats per resource; keep the pinned resource's row.
        const records = Array.isArray(payload)
          ? S.normalizeRecords(payload, O.parseTimestamp, { perResource: true })
          : [];
        state.dayGrid.records = records;
        // `event: true` copies of a workshop block the pinned machine like the
        // events feed does; the normaliser drops them, so keep them for the
        // reserved overlay. Their title only repeats the machine's name.
        state.dayGrid.eventBlocks = (Array.isArray(payload) ? payload : [])
          .filter((record) => record && record.event === true && String(record.resourceId) === String(pin.id))
          .map((record) => {
            const from = O.parseTimestamp(record.start);
            const to = O.parseTimestamp(record.end);
            if (!from || !to) return null;
            const title = String(record.title || "").trim();
            const resourceName = String(record.resourceName || "").trim();
            return {
              start: from.stamp,
              end: to.stamp,
              name: !title || title === resourceName ? "Event" : title,
            };
          })
          .filter(Boolean);
        state.dayGrid.status = Array.isArray(payload) ? "ready" : "error";
        state.dayGrid.error = !Array.isArray(payload);
        state.dayGrid.revision += 1;
        scheduleEnsure();
      })
      .catch(() => failDayGrid(key))
      .finally(() => clearTimeout(timeout));
  }

  function failDayGrid(key) {
    if (state.dayGrid.key !== key) return;
    state.dayGrid.records = [];
    state.dayGrid.eventBlocks = [];
    state.dayGrid.status = "error";
    state.dayGrid.error = true;
    state.dayGrid.revision += 1;
    scheduleEnsure();
  }

  /**
   * `config.luma.source` is the built-in portal's calendar. content.js only
   * runs on that portal (the manifest names one origin), so the gate is the
   * setting rather than the origin; the overview needs the origin check because
   * its page can run anywhere. The heatmap has its own switch, independent of
   * the overview's *Luma events in overview* row.
   */
  function dayGridLumaEnabled() {
    return (
      hasExtensionApis &&
      Boolean(cfg.luma?.source) &&
      state.settings.dayGridEvents !== false
    );
  }

  function loadDayGridLuma() {
    if (!dayGridLumaEnabled()) {
      if (state.dayGrid.events.length) {
        state.dayGrid.events = [];
        state.dayGrid.lumaStatus = "idle";
        state.dayGrid.revision += 1;
        scheduleEnsure();
      }
      return;
    }
    if (state.dayGrid.lumaStatus !== "idle") return;
    state.dayGrid.lumaStatus = "loading";

    chrome.runtime.sendMessage({ type: "onejob:luma-events" }, (response) => {
      const error = chrome.runtime.lastError;
      state.dayGrid.lumaStatus = "ready";
      if (error || !response?.ok) return;

      state.dayGrid.events = (response.entries || [])
        .map((entry) => O.normalizeLumaEvent(entry))
        .filter(Boolean)
        .map((event) => ({
          start: event.stamp,
          end: event.endStamp,
          name: event.coworker,
          url: event.url,
        }));
      state.dayGrid.revision += 1;
      scheduleEnsure();
    });
  }

  /**
   * The member's own bookings, so their blocks can be marked. Nexudus returns
   * only *active* bookings here ("List My Bookings"), so a finished one never
   * arrives; the records are kept whole (id, resource, span) and the first one
   * that names its coworker also tells the grid who the member is, which is
   * how a finished booking is recognised in the calendar feed. Times are naive
   * local strings.
   */
  async function loadDayGridMine(pin) {
    const { start, end } = dayGridWindow();
    const key = `${pin.id}|${start.getTime()}|${end.getTime()}`;
    if (state.dayGrid.mineKey === key) return;

    state.dayGrid.mineKey = key;
    state.dayGrid.mine = [];
    state.dayGrid.mineStatus = "loading";
    state.dayGrid.revision += 1;

    const token = readAccessToken();
    if (!token) {
      state.dayGrid.mineStatus = "idle";
      return;
    }

    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const base = `${U.apiBaseUrl(webAddress)}/api/public/bookings/my`;
    const records = [];

    try {
      for (let page = 1; page <= 5; page += 1) {
        const params = new URLSearchParams({
          from_Booking_FromTime: O.toQueryTimestamp(start),
          to_Booking_FromTime: O.toQueryTimestamp(end),
          orderBy: "FromTime",
          dir: "0",
          size: "100",
          page: String(page),
        });
        const response = await fetch(`${base}?${params.toString()}`, {
          method: "GET",
          credentials: "omit",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            "x-nx-app-name": "portal",
            "X-Use-Timezone": "true",
          },
        });
        if (!response.ok) break;
        const payload = await response.json();
        if (!Array.isArray(payload?.Records)) break;
        records.push(...payload.Records);
        if (!payload.HasNextPage) break;
      }
    } catch {
      if (state.dayGrid.mineKey === key) state.dayGrid.mineStatus = "error";
      return;
    }

    if (state.dayGrid.mineKey !== key) return;
    // Not narrowed to the pin: a linked booking carries the id the calendar
    // feed repeats for this resource, and the member's identity is what marks a
    // finished booking, which `/api/public/bookings/my` no longer lists.
    const own = records.filter((record) => record && record.Cancelled !== true);
    state.dayGrid.mine = own
      .map((record) => {
        const from = O.parseTimestamp(record.FromTime || record.fromTime || record.start);
        const to = O.parseTimestamp(record.ToTime || record.toTime || record.end);
        if (!from || !to) return null;
        return {
          id: record.Id != null ? String(record.Id) : "",
          resourceId: record.ResourceId != null ? String(record.ResourceId) : "",
          start: from.stamp,
          end: to.stamp,
        };
      })
      .filter(Boolean);

    const who = own.find((record) => record.CoworkerId != null || record.CoworkerFullName);
    if (who) {
      state.dayGrid.me = {
        id: who.CoworkerId != null ? String(who.CoworkerId) : "",
        name: String(who.CoworkerFullName || "").trim(),
      };
    }
    state.dayGrid.mineStatus = "ready";
    state.dayGrid.revision += 1;
    scheduleEnsure();
  }

  /**
   * Workshop reservations of the pinned resource, from the same
   * `fullCalendarEvents` feed the overview's *Reserved* rows use. They block
   * the resource, so the grid draws them as busy; space-wide events
   * (`resourceId: 0`) are ignored.
   */
  async function loadDayGridReserved(pin) {
    const { start, end } = dayGridWindow();
    const key = `${pin.id}|${start.getTime()}|${end.getTime()}`;
    if (state.dayGrid.reservedKey === key) return;

    state.dayGrid.reservedKey = key;
    state.dayGrid.reserved = [];
    state.dayGrid.reservedStatus = "loading";
    state.dayGrid.revision += 1;

    const token = readAccessToken();
    if (!token) {
      state.dayGrid.reservedStatus = "idle";
      return;
    }

    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const params = new URLSearchParams({
      start: O.toPortalIso(start),
      end: O.toPortalIso(end),
    });

    try {
      const response = await fetch(
        `${U.apiBaseUrl(webAddress)}/en/bookings/fullCalendarEvents?${params.toString()}`,
        {
          method: "GET",
          credentials: "omit",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            "x-nx-app-name": "portal",
            "X-Use-Timezone": "true",
          },
        },
      );
      if (!response.ok) throw new Error("events");
      const payload = await response.json();
      if (state.dayGrid.reservedKey !== key) return;

      state.dayGrid.reserved = (Array.isArray(payload) ? payload : [])
        .filter((record) => record && String(record.resourceId) === String(pin.id))
        .map((record) => {
          const from = O.parseTimestamp(record.start);
          const to = O.parseTimestamp(record.end);
          if (!from || !to) return null;
          return {
            start: from.stamp,
            end: to.stamp,
            name: String(record.title || record.shortDescription || "Reserved"),
          };
        })
        .filter(Boolean);
      state.dayGrid.reservedStatus = "ready";
      state.dayGrid.revision += 1;
      scheduleEnsure();
    } catch {
      if (state.dayGrid.reservedKey === key) state.dayGrid.reservedStatus = "error";
    }
  }

  /**
   * Reserved spans from the events feed plus the `event: true` copies in the
   * bookings feed, deduped by span: the events feed names the workshop and is
   * kept when both carry the same block.
   */
  function mergedDayGridReserved() {
    const merged = new Map();
    for (const event of [...state.dayGrid.reserved, ...state.dayGrid.eventBlocks]) {
      if (!event) continue;
      const key = `${event.start}-${event.end}`;
      if (!merged.has(key)) merged.set(key, event);
    }
    return [...merged.values()];
  }

  function renderDayGrid(grid, pin) {
    const config = cfg.dayGrid || {};
    const model = S.dayGrid(state.dayGrid.records, [{ id: pin.id, allocation: pin.allocation }], {
      daysBack: config.daysBack,
      daysAhead: config.daysAhead,
      hourFrom: config.hourFrom,
      hourTo: config.hourTo,
      events: dayGridLumaEnabled() ? state.dayGrid.events : [],
      mine: state.dayGrid.mine,
      me: state.dayGrid.me,
      reserved: mergedDayGridReserved(),
    });
    const now = new Date();
    const visible = visibleWeekKey();
    const visibleWeek = model.weeks.find((week) => S.dayKey(week.start) === visible)?.index;
    const inVisibleWeek = (day) => visibleWeek != null && day.weekIndex === visibleWeek;
    const today = S.dayKey(now);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    const table = document.createElement("div");
    table.className = "onejob-daygrid-grid";

    const weekCorner = document.createElement("span");
    weekCorner.className = "onejob-daygrid-corner";
    table.appendChild(weekCorner);
    for (const week of model.weeks) {
      const label = document.createElement("span");
      label.className = `onejob-daygrid-week${S.dayKey(week.start) === visible ? " is-visible" : ""}`;
      label.style.gridColumn = `span ${week.span || 7}`;
      label.textContent = week.label;
      label.title = weekRangeLabel(week.start);
      table.appendChild(label);
    }

    const shortWeekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
    const headerCell = (day, className) => {
      const weekday = day.date.getDay();
      const node = document.createElement("span");
      node.className = [
        className,
        day.key === today ? "is-today" : "",
        weekday === 0 || weekday === 6 ? "is-weekend" : "",
        inVisibleWeek(day) ? "is-visible-week" : "",
      ].filter(Boolean).join(" ");
      node.title = dayLabel(day.date);
      return node;
    };

    const weekdayCorner = document.createElement("span");
    weekdayCorner.className = "onejob-daygrid-corner";
    table.appendChild(weekdayCorner);
    for (const day of model.days) {
      const name = headerCell(day, "onejob-daygrid-weekday");
      name.textContent = shortWeekday.format(day.date);
      table.appendChild(name);
    }

    const scale = document.createElement("span");
    scale.className = "onejob-daygrid-scale";
    scale.setAttribute("aria-hidden", "true");
    const axisHours = model.hourTo - model.hourFrom;
    const tickStep = axisHours <= 12 ? 3 : 6;
    const ticks = [];
    for (let hour = model.hourFrom; hour < model.hourTo; hour += tickStep) ticks.push(hour);
    ticks.push(model.hourTo);
    table.style.setProperty("--onejob-daygrid-tick", `${(tickStep / axisHours) * 100}%`);
    for (const hour of [...new Set(ticks)]) {
      const tick = document.createElement("span");
      tick.style.top = `${((hour - model.hourFrom) / axisHours) * 100}%`;
      tick.textContent = `${padHour(hour)}:00`;
      scale.appendChild(tick);
    }
    table.appendChild(scale);

    for (const day of model.days) {
      const link = document.createElement("a");
      const weekday = day.date.getDay();
      link.className = [
        "onejob-daygrid-day",
        day.key === today ? "is-today" : "",
        day.date.getTime() < todayStart ? "is-past" : "",
        weekday === 0 || weekday === 6 ? "is-weekend" : "",
        inVisibleWeek(day) ? "is-visible-week" : "",
      ].filter(Boolean).join(" ");
      link.href = dayGridHref(day.date, pin);
      link.dataset.day = day.key;
      const text = dayGridDayLabel(day);
      link.title = text;
      link.setAttribute("aria-label", text);

      for (const block of day.blocks) link.appendChild(dayGridBlockNode(block, pin));
      for (const event of day.events) link.appendChild(dayGridEventNode(event));
      if (day.key === today) link.appendChild(dayGridElapsedNode(day, now, model));
      table.appendChild(link);
    }

    // The dates sit under the columns so the weekday names can sit above them.
    const dateCorner = document.createElement("span");
    dateCorner.className = "onejob-daygrid-corner";
    table.appendChild(dateCorner);
    for (const day of model.days) {
      const number = headerCell(day, "onejob-daygrid-daynum");
      number.textContent = String(day.date.getDate());
      table.appendChild(number);
    }

    const content = [];
    if (state.dayGrid.error) {
      const note = document.createElement("p");
      note.className = "onejob-daygrid-note";
      note.textContent = "Bookings unavailable";
      content.push(note);
    } else {
      content.push(dayGridSummary(model, now));
    }
    content.push(table);
    grid.replaceChildren(...content);
    scheduleDayGridSummary(grid, model);
  }

  /** Keep "now" in the next-free line honest while the page stays open. */
  function scheduleDayGridSummary(grid, model) {
    if (state.dayGrid.summaryTimer) clearTimeout(state.dayGrid.summaryTimer);
    const update = () => {
      const node = grid.isConnected ? grid.querySelector(".onejob-daygrid-summary") : null;
      if (!node) {
        state.dayGrid.summaryTimer = 0;
        return;
      }
      const now = new Date();
      const gap = nextDayGridFreeGap(model, now);
      node.textContent = gap
        ? `Next free: ${dayGridFreeLabel(gap, now)}`
        : "No free time in these four weeks.";
      const elapsed = grid.querySelector(".onejob-daygrid-elapsed");
      if (elapsed) {
        elapsed.style.height = `${dayGridElapsedHeight(
          Number(elapsed.dataset.start),
          Number(elapsed.dataset.end),
          now,
        )}%`;
      }
      state.dayGrid.summaryTimer = setTimeout(
        update,
        (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 20,
      );
    };
    state.dayGrid.summaryTimer = setTimeout(update, 1000);
  }

  /** Every column links to that day's week. */
  function dayGridHref(date, pin) {
    const params = new URLSearchParams(location.search);
    const monday = S.dayGridRange({ now: date }).current;
    const end = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7);
    params.set("start", O.toPortalIso(monday));
    params.set("end", O.toPortalIso(end));
    if (pin?.id) params.set(U.RESOURCE_PARAM, String(pin.id));
    return `${location.pathname}?${params.toString()}${location.hash}`;
  }

  function dayGridSummary(model, now) {
    const node = document.createElement("p");
    node.className = "onejob-daygrid-summary";
    const gap = nextDayGridFreeGap(model, now);
    node.textContent = gap
      ? `Next free: ${dayGridFreeLabel(gap, now)}`
      : "No free time in these four weeks.";
    return node;
  }

  function nextDayGridFreeGap(model, now) {
    const stamp = now.getTime();
    const minimum = 30 * 60 * 1000;
    for (const gap of model.free || []) {
      const from = Math.max(gap.start, stamp);
      if (gap.end - from < minimum) continue;
      return {
        start: from,
        end: gap.end,
        ongoing: gap.start <= stamp && stamp < gap.end,
      };
    }
    return null;
  }

  function dayGridFreeLabel(gap, now) {
    const start = new Date(gap.start);
    const end = new Date(gap.end);
    const startDay = relativeDayLabel(start, now);
    const endDay = relativeDayLabel(end, now);
    const startTime = timeLabel(gap.start);
    const endTime = timeLabel(gap.end);
    const sameDay = S.dayKey(start) === S.dayKey(end);

    if (gap.ongoing) {
      return sameDay ? `now–${endTime}` : `now – ${endDay} ${endTime}`;
    }
    if (sameDay) return `${startDay} ${startTime}–${endTime}`;
    return `${startDay} ${startTime} – ${endDay} ${endTime}`;
  }

  function relativeDayLabel(date, now) {
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (S.dayKey(date) === S.dayKey(now)) return "today";
    if (S.dayKey(date) === S.dayKey(tomorrow)) return "tomorrow";
    return dayLabel(date);
  }

  function dayGridDayLabel(day) {
    const details = [];
    if (day.blocks.length) {
      details.push(`bookings ${day.blocks.map((block) => dayGridSpanLabel(block.start, block.end)).join(", ")}`);
    }
    if (day.events.length) details.push(`Luma ${day.events.map((event) => W.eventTooltip(event)).join(", ")}`);
    if (!details.length) return `${dayLabel(day.date)}: free all day. Open this week.`;
    return `${dayLabel(day.date)}: ${details.join("; ")}. Open this week.`;
  }

  function dayGridSpanLabel(start, end) {
    const from = new Date(start);
    const to = new Date(end);
    if (S.dayKey(from) === S.dayKey(to)) return `${timeLabel(start)}–${timeLabel(end)}`;
    return `${dayLabel(from)} ${timeLabel(start)} – ${dayLabel(to)} ${timeLabel(end)}`;
  }

  function dayGridElapsedNode(day, now, model) {
    const node = document.createElement("span");
    node.className = "onejob-daygrid-elapsed";
    const start = dayGridAxisStamp(day.date, model.hourFrom);
    const end = dayGridAxisStamp(day.date, model.hourTo);
    node.dataset.start = String(start);
    node.dataset.end = String(end);
    node.style.height = `${dayGridElapsedHeight(start, end, now)}%`;
    return node;
  }

  function dayGridAxisStamp(date, hour) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour).getTime();
  }

  function dayGridElapsedHeight(start, end, now) {
    const stamp = now instanceof Date ? now.getTime() : Number(now);
    if (!Number.isFinite(stamp) || end <= start) return 0;
    return Math.max(0, Math.min(100, ((stamp - start) / (end - start)) * 100));
  }

  function dayGridBlockNode(block, pin) {
    const node = document.createElement("span");
    node.className = [
      "onejob-daygrid-block",
      block.reserved ? "is-reserved" : "is-booking",
      block.mine ? "is-mine" : "",
      block.linked ? "is-linked" : "",
    ].filter(Boolean).join(" ");
    node.style.top = `${block.top}%`;
    node.style.height = `${block.height}%`;
    const units = Math.max(1, Math.floor(Number(block.unitCount ?? block.count) || 1));
    node.style.left = `${(block.lane / block.lanes) * 100}%`;
    node.style.width = `${(units / block.lanes) * 100}%`;
    node.title = W.blockTooltip(block, pin?.name);
    return node;
  }

  function dayGridEventNode(event) {
    const node = document.createElement("span");
    node.className = "onejob-daygrid-event";
    node.style.top = `${event.top}%`;
    node.style.height = `${event.height}%`;
    node.title = W.eventTooltip(event);
    return node;
  }

  function timeLabel(stamp) {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(
      new Date(stamp),
    );
  }

  function dayLabel(date) {
    return new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(date);
  }

  function weekRangeLabel(start) {
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return `${dayLabel(start)} – ${dayLabel(end)}`;
  }

  function padHour(value) {
    return String(value).padStart(2, "0");
  }

  function onDayGridClick(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const day = target.closest(".onejob-daygrid-day");
    if (!day) return;

    const pin = dayGridPin();
    if (pin) rememberPinnedResource(pin);

    event.preventDefault();
    try {
      history.pushState(history.state, "", day.href);
      // React Router only reacts to history events; pushState alone is invisible.
      window.dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    } catch {
      location.assign(day.href);
    }
  }

  function resourcesForGroup(slug, groupName) {
    return (state.groups?.resources || [])
      .filter((resource) => resource.type === slug && resource.group === groupName)
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }

  function findResource(id) {
    const value = String(id);
    return (state.groups?.resources || []).find((resource) => resource.id === value) || null;
  }

  function groupKey(slug, name) {
    return `${slug}|${name}`;
  }

  function toggleResourcesMenu() {
    const keepFocus = document.activeElement?.classList?.contains("onejob-resources-toggle");
    state.resourcesMenuOpen = !state.resourcesMenuOpen;
    const item = document.getElementById(NAV_ID);
    if (item) fillMenu(item);
    if (isSheetOpen()) fillSheet();
    if (keepFocus) {
      [...document.querySelectorAll(".onejob-resources-toggle")]
        .find((toggle) => toggle.getClientRects().length)
        ?.focus();
    }
  }

  function toggleGroup(key) {
    const keepFocus = document.activeElement?.classList?.contains("onejob-group-toggle");
    if (state.expandedGroups.has(key)) state.expandedGroups.delete(key);
    else state.expandedGroups.add(key);
    const item = document.getElementById(NAV_ID);
    if (item) fillMenu(item);
    if (isSheetOpen()) fillSheet();
    if (keepFocus) {
      [...document.querySelectorAll(".onejob-group-toggle")]
        .find((toggle) => toggle.dataset.groupKey === key && toggle.getClientRects().length)
        ?.focus();
    }
  }

  /** Start the tour directly from the menu; unlike the first visit, this is explicit. */
  function startFeatureTour() {
    if (state.tour || state.tourStarting) return;
    state.tourRequested = true;
    maybeStartTour();
  }

  function readNavTypes(list) {
    const bookings = findBookingsItem(list);
    if (!bookings) return [];
    const types = [];
    for (const link of bookings.querySelectorAll('a[href*="/bookings/"]')) {
      let path;
      try {
        path = new URL(link.href, location.href).pathname;
      } catch {
        continue;
      }
      const info = U.parseBookingPath(path);
      if (!info || info.type === "all") continue;
      if (types.some((type) => type.slug === info.type)) continue;
      types.push({ slug: info.type, label: (link.textContent || "").trim() || G.typeLabel(info.type) });
    }
    return types;
  }

  function menuLink({ label, href, active, title, onActivate }) {
    const link = document.createElement("a");
    link.className = `onejob-link${active ? " is-active" : ""}`;
    link.href = href;
    link.appendChild(document.createTextNode(label));
    link.setAttribute("role", "menuitem");
    if (title) link.title = title;
    link.addEventListener("click", () => {
      if (onActivate) onActivate();
      closeMenu();
      closeSheet();
    });
    return link;
  }

  /**
   * The whole group row is the toggle. Clicking a group name used to jump to
   * that group's calendar, which is what testers did instead of expanding the
   * list — the group's calendar is the "Show all" row at the end of the list now.
   */
  function groupToggle({ group, key, expanded, active }) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `onejob-group-toggle${active ? " is-active" : ""}`;
    button.dataset.group = group.name;
    button.dataset.groupKey = key;
    button.setAttribute("aria-expanded", String(expanded));
    button.setAttribute("aria-label", `${expanded ? "Hide" : "Show"} ${group.label} resources`);

    const label = document.createElement("span");
    label.className = "onejob-group-label";
    label.textContent = group.label;

    const chevron = document.createElement("span");
    chevron.className = "onejob-group-chevron";
    chevron.innerHTML = CHEVRON_ICON;

    button.append(label, chevron);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleGroup(key);
    });
    return button;
  }

  function pinButton(resource) {
    const pinned = state.pins.some((pin) => pin.id === resource.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `onejob-pin-button${pinned ? " is-pinned" : ""}`;
    button.title = pinned ? "Unpin resource" : "Pin resource";
    button.setAttribute("aria-label", `${pinned ? "Unpin" : "Pin"} ${resource.name || resource.id}`);
    button.setAttribute("aria-pressed", String(pinned));
    button.innerHTML = pinned ? PIN_FILLED_ICON : PIN_ICON;
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      togglePin(resource);
    });
    return button;
  }

  async function togglePin(resource) {
    const id = String(resource.id);
    const exists = state.pins.some((pin) => pin.id === id);
    if (exists) {
      state.pins = state.pins.filter((pin) => pin.id !== id);
    } else {
      state.pins = [
        ...state.pins,
        {
          id,
          name: resource.name || "",
          group: resource.group || "",
          type: resource.type || "",
        },
      ];
    }
    await storageSet(cfg.storageKeys.pins, state.pins);
    state.signature = "";
    scheduleEnsure();

    // Pinning during the tour's pin step is the success case; the availability step
    // then follows this machine to its calendar.
    if (!exists && state.tour?.id === "pin") {
      state.tourPinId = id;
      state.tour.next();
    }
  }

  /* ------------------------------------------------------------------ *
   * Pinned resource (per-tab marker + the strip's Show all link)
   * ------------------------------------------------------------------ */

  function readPinnedSession() {
    try {
      const raw = sessionStorage.getItem(cfg.storageKeys.pinnedSession);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function rememberPinnedResource(resource) {
    try {
      sessionStorage.setItem(
        cfg.storageKeys.pinnedSession,
        JSON.stringify({
          id: String(resource.id),
          name: resource.name || "",
          group: resource.group || "",
          type: resource.type || "",
        }),
      );
    } catch {
      /* storage can be unavailable in private modes */
    }
  }

  function clearPinnedResource() {
    try {
      sessionStorage.removeItem(cfg.storageKeys.pinnedSession);
    } catch {
      /* ignore */
    }
  }

  function currentPinnedId() {
    const fromUrl = U.currentPinnedResource(location.search);
    if (fromUrl) return fromUrl;
    const session = readPinnedSession();
    return session && session.id ? String(session.id) : "";
  }

  /** The resource shown by the portal's single-resource calendar. */
  function viewedResource() {
    const info = U.parseBookingPath(location.pathname);
    if (!info || info.view !== "calendar") return null;
    const id = currentPinnedId();
    if (!id) return null;

    const cached = findResource(id);
    const session = readPinnedSession();
    const saved = session && String(session.id) === id ? session : null;
    const type = saved?.type || cached?.type || info.type;
    if (type !== info.type) return null;

    return {
      id,
      name: saved?.name || cached?.name || `Resource ${id}`,
      group: saved?.group || cached?.group || U.currentGroup(location.search),
      type,
    };
  }

  /**
   * The pinned resource's group. Keeping it in the "show all" link means the
   * calendar returns to the same category (CNC Machining) instead of starting
   * at the first resource of the whole type (3D printing).
   */
  function pinnedGroup(pin) {
    const resource = pin?.id ? findResource(pin.id) : null;
    return pin?.group || resource?.group || U.currentGroup(location.search);
  }

  function showAllHref() {
    const info = U.parseBookingPath(location.pathname);
    const pin = readPinnedSession();
    const type = info?.type || pin?.type || "all";
    const view = info?.view || cfg.defaultView;
    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    const { start, end } = U.currentRange(location.search);
    return U.bookingHref({ webAddress, type, view, group: pinnedGroup(pin), start, end });
  }

  /* ------------------------------------------------------------------ *
   * Resource groups (API + cache)
   * ------------------------------------------------------------------ */

  async function refreshGroups({ force = false } = {}) {
    const stored = await storageGet(cfg.storageKeys.groups);
    // v2 caches only had groups; keep using them while the resource list is
    // fetched so the menu does not go blank after an upgrade.
    const cached =
      stored && [cfg.cache.groupsVersion, 2, 3, 4].includes(stored.version) ? stored : null;
    if (cached) {
      state.groups = cached;
      state.groupsVersion += 1;
      scheduleEnsure();
    }

    const isFresh =
      cached &&
      cached.version === cfg.cache.groupsVersion &&
      Date.now() - (cached.fetchedAt || 0) < cfg.cache.groupsTtlMs;
    if (isFresh && !force) return;

    const fresh = await fetchGroups();
    if (!fresh) return;

    state.groups = fresh;
    state.groupsVersion += 1;
    await storageSet(cfg.storageKeys.groups, fresh);
    scheduleEnsure();
  }

  async function fetchGroups() {
    const token = readAccessToken();
    if (!token) return null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), cfg.api.timeoutMs);
    try {
      const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
      const response = await fetch(`${U.apiBaseUrl(webAddress)}${cfg.api.resourcesPath}`, {
        method: "GET",
        credentials: "omit",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          "x-nx-app-name": "portal",
          "X-Use-Timezone": "true",
        },
        signal: controller.signal,
      });
      if (!response.ok) return null;

      const payload = await response.json();
      return {
        version: cfg.cache.groupsVersion,
        fetchedAt: Date.now(),
        groupsBySlug: G.groupsBySlugFromPayload(payload),
        resources: G.resourceListFromPayload(payload),
        resourceCount: G.resourcesFromPayload(payload).length,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  function readAccessToken() {
    const raw = readCookie(cfg.portal.authCookie);
    if (!raw) return null;
    let session;
    try {
      session = JSON.parse(decodeURIComponent(raw));
    } catch {
      return null;
    }
    if (!session || !session.access_token) return null;
    if (typeof session.expires_at === "number" && session.expires_at <= Date.now()) return null;
    return session.access_token;
  }

  /**
   * The pinned-overview page runs on the extension origin, where the portal's
   * AUTH_TOKEN cookie is not readable. Mirror the token into storage whenever
   * the content script sees a live session.
   */
  function rememberSession() {
    if (!hasExtensionApis) return;
    const token = readAccessToken();
    if (!token) return;

    let expiresAt = 0;
    const raw = readCookie(cfg.portal.authCookie);
    if (raw) {
      try {
        const session = JSON.parse(decodeURIComponent(raw));
        if (typeof session?.expires_at === "number") expiresAt = session.expires_at;
      } catch {
        /* ignore */
      }
    }

    const webAddress = U.webAddressFromLocation(location.pathname) || cfg.portal.webAddress;
    storageSet(cfg.storageKeys.session, {
      accessToken: token,
      webAddress,
      /** Which portal this came from, so the overview links back to it. */
      origin: location.origin,
      expiresAt,
      savedAt: Date.now(),
    });
  }

  function readCookie(name) {
    for (const part of document.cookie.split(";")) {
      const index = part.indexOf("=");
      if (index === -1) continue;
      if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
    }
    return null;
  }

  /* ------------------------------------------------------------------ *
   * Settings + storage
   * ------------------------------------------------------------------ */

  /**
   * Hides the portal's own FullCalendar when the member turns the popup's
   * "Portal calendar" switch off. `.fc` only exists on the bookings calendar,
   * and the extension's availability grid and week view keep working because
   * they live in their own shadow roots and markup.
   *
   * The calendar is more than `.fc`. On the portal, `<main>` holds one
   * classless wrapper div whose children are the menu (a div around
   * `header.fixed-header` — the member keeps that), the filter toolbar (type,
   * book from/until, the filters and the View menu) and the `<section>` with
   * the calendar: the portal's own header row (week range, prev/next) and
   * the card that a bare `.fc` rule leaves behind as a dark empty block.
   * The rules below therefore hide the section and its immediate previous
   * sibling rather than anything by class name. `display: none` keeps the
   * nodes in the DOM, so React never notices, the strips keep their anchors,
   * `.fc-timegrid-col` is still countable for the `,` `.` week stepping and
   * the XHR filtering in page.js is untouched.
   */
  function applyPortalCalendarVisibility() {
    const id = "onejob-portal-calendar-style";
    let style = document.getElementById(id);
    const root = document.head || document.documentElement;
    if (!style && root) {
      style = document.createElement("style");
      style.id = id;
      // Both rules are gated on the <html> class, so the style can stay in
      // the head permanently; the class below carries the state.
      style.textContent =
        // The calendar grid itself, wherever it is.
        "html.onejob-no-portal-calendar .fc{display:none!important}" +
        // The section around it: the portal's own calendar header (the date
        // range and the prev/next buttons) and the card whose dark empty
        // block a bare .fc rule leaves behind.
        "html.onejob-no-portal-calendar section:has(.fc){display:none!important}" +
        // The toolbar in front of the section (type, book from/until, the
        // filters and the View menu). CSS forbids a nested :has(), so it
        // cannot be selected as the sibling in front of section:has(.fc);
        // the marker class below is added in JS instead.
        "html.onejob-no-portal-calendar .onejob-portal-calendar-toolbar{display:none!important}";
      root.appendChild(style);
    }
    if (!style && !root) {
      // document_start can run before even <html> exists; try again once
      // the parser has produced a head. The calendar renders much later.
      document.addEventListener("DOMContentLoaded", () => applyPortalCalendarVisibility(), { once: true });
      return;
    }
    // Scope to bookings routes: the class is re-evaluated on every ensure
    // pass, so SPA navigation away from the calendar restores the page even
    // if another portal screen ever embeds a FullCalendar of its own.
    const hide = state.settings.portalCalendar === false && Boolean(U.parseBookingPath(location.pathname));
    document.documentElement?.classList.toggle("onejob-no-portal-calendar", hide);

    // Mark the calendar toolbar — the section's immediate previous sibling
    // inside the wrapper that also holds the header/menu div, which must
    // stay — so the style above can hide it. Re-runs every ensure pass, so a
    // React re-render that replaces the node is corrected within a beat.
    const section = document.querySelector(".fc")?.closest("section");
    const toolbar =
      section?.previousElementSibling &&
      !section.previousElementSibling.querySelector("header, nav") &&
      !(section.previousElementSibling.id || "").startsWith("onejob")
        ? section.previousElementSibling
        : null;
    document.querySelectorAll(".onejob-portal-calendar-toolbar").forEach((el) => {
      if (el !== toolbar) el.classList.remove("onejob-portal-calendar-toolbar");
    });
    toolbar?.classList.add("onejob-portal-calendar-toolbar");
  }

  function readCachedSettings() {
    try {
      const raw = localStorage.getItem(cfg.storageKeys.settingsCache);
      return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function writeCachedSettings(settings) {
    try {
      localStorage.setItem(cfg.storageKeys.settingsCache, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }

  async function loadSettings() {
    const stored = await storageGet(cfg.storageKeys.settings);
    return { ...DEFAULT_SETTINGS, ...(stored || {}) };
  }

  async function loadPins() {
    const stored = hasExtensionApis ? await storageGet(cfg.storageKeys.pins) : readLocalPins();
    return normalizePins(stored);
  }

  function readLocalPins() {
    try {
      return JSON.parse(localStorage.getItem(cfg.storageKeys.pins) || "[]");
    } catch {
      return [];
    }
  }

  function normalizePins(value) {
    if (!Array.isArray(value)) return [];
    return value
      .map((pin) => (typeof pin === "string" ? { id: pin } : pin))
      .filter((pin) => pin && pin.id)
      .map((pin) => ({
        id: String(pin.id),
        name: String(pin.name || ""),
        group: String(pin.group || ""),
        type: String(pin.type || ""),
      }));
  }

  function storageGet(key) {
    return new Promise((resolve) => {
      if (!hasExtensionApis) return resolve(undefined);
      try {
        chrome.storage.local.get([key], (result) => resolve(result ? result[key] : undefined));
      } catch {
        resolve(undefined);
      }
    });
  }

  function storageSet(key, value) {
    return new Promise((resolve) => {
      if (!hasExtensionApis) return resolve();
      try {
        chrome.storage.local.set({ [key]: value }, () => resolve());
      } catch {
        resolve();
      }
    });
  }

  function onStorageChanged(changes, area) {
    if (area && area !== "local") return;

    if (changes[cfg.storageKeys.settings]) {
      state.settings = { ...DEFAULT_SETTINGS, ...(changes[cfg.storageKeys.settings].newValue || {}) };
      writeCachedSettings(state.settings);
      notifyPage(state.settings);
      applyPortalCalendarVisibility();
      state.signature = "";
      scheduleEnsure();
      if (state.settings.navMenu !== false && !state.groups) refreshGroups();
    }

    if (changes[cfg.storageKeys.pins]) {
      state.pins = normalizePins(changes[cfg.storageKeys.pins].newValue);
      state.signature = "";
      scheduleEnsure();
    }

    if (changes[cfg.storageKeys.refreshRequest]) refreshGroups({ force: true });

    if (changes[cfg.storageKeys.tourRequest] && changes[cfg.storageKeys.tourRequest].newValue) {
      state.tourRequested = true;
      storageSet(cfg.storageKeys.tourRequest, 0);
      scheduleTour();
    }
  }
})();
