/* global chrome, OneJobConfig, OneJobUrl, OneJobOverview, OneJobGroups, OneJobStats, OneJobWeekGrid, OneJobBookingDialog, OneJobKeyboardShortcuts */

/**
 * The category week view: every resource of a menu group in one week grid.
 * Mounted into the in-portal overlay by content.js; the markup lives in a
 * shadow root so its generic class names cannot collide with the portal's
 * Bootstrap styles.
 */
(() => {
  "use strict";

  const cfg = OneJobConfig;
  const U = OneJobUrl;
  const O = OneJobOverview;
  const G = OneJobGroups;
  const S = OneJobStats;
  const W = OneJobWeekGrid;
  const K = OneJobKeyboardShortcuts;

  const SUCCESS_MS = 8 * 1000;
  const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
  const DAY_NUMBER = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  const DAY_TITLE = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const CLOCK = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });

  function weekCfg() {
    return cfg.weekGrid || {};
  }

  function normalizeLayoutMode(mode) {
    return mode === "horizontal" || mode === "vertical" ? mode : "";
  }

  /** The time-axis layout: Caro is the original vertical grid, Yannik Kiosk its transpose. */
  function layoutMode() {
    if (state.requestedLayout) return state.requestedLayout;
    const stored = state.settings?.weekGridLayout;
    const preference = normalizeLayoutMode(stored) || weekCfg().layout;
    return preference === "horizontal" ? "horizontal" : "vertical";
  }

  function isHorizontal() {
    return layoutMode() === "horizontal";
  }

  function layoutViewLabel() {
    return isHorizontal()
      ? weekCfg().horizontalLabel || "Yannik Kiosk View"
      : weekCfg().label || "Caro Week View";
  }

  function layoutChoices() {
    return [
      {
        id: "vertical",
        label: weekCfg().verticalShortLabel || "Caro",
        shortcut: "v",
        title: "Caro layout: time runs vertically",
      },
      {
        id: "horizontal",
        label: weekCfg().horizontalShortLabel || "Yannik",
        shortcut: "y",
        title: "Yannik Kiosk layout: time runs horizontally",
      },
    ];
  }

  /**
   * Physical codes of the keys that type `+`/`=` or `-` in the active layout.
   * On ISO boards the `+` key's Shift variant can type `*`, `±`, `?`…, so the
   * character alone does not find it; the layout map (Chromium only) does.
   */
  let growCodes = null;
  let shrinkCodes = null;

  function loadKeyLayout() {
    if (growCodes || typeof navigator === "undefined" || !navigator.keyboard?.getLayoutMap) return;
    navigator.keyboard
      .getLayoutMap()
      .then((map) => {
        const grow = new Set();
        const shrink = new Set();
        map.forEach((char, code) => {
          if (char === "+" || char === "=") grow.add(code);
          else if (char === "-") shrink.add(code);
        });
        growCodes = grow;
        shrinkCodes = shrink;
      })
      .catch(() => {});
  }

  function emptyState() {
    return {
      session: null,
      settings: null,
      cachedGroups: null,
      /** The whole published list; `resources` is what the current mode shows. */
      allResources: [],
      resources: [],
      pins: [],
      /** "single" (the pinned machine it opened from), "pinned", "mine" or "category". */
      mode: "category",
      /** { type, group, label } of the menu group the view was opened from. */
      scope: null,
      viewMode: "week",
      weekOffset: 0,
      dayOffset: 0,
      /** weekStart ms -> { fetchedAt, records, reserved, mine, me }. */
      weeks: {},
      /** Resource id -> Set of ids linked to it, both directions. */
      links: new Map(),
      linksLoaded: false,
      events: [],
      /** Keyboard slot cursor: { dayIndex, columnIndex, minutes } or null. */
      cursor: null,
      /** Arm the cursor after the first model render (set by mount options). */
      wantCursor: false,
      /** Explicit layout requested while opening, applied after settings load. */
      requestedLayout: "",
    eventsStatus: "idle",
    loading: false,
    error: null,
    resourcesError: null,
      notice: "",
      success: null,
      updatedAt: null,
      webAddress: cfg.portal.webAddress,
      origin: cfg.portal.origin,
      model: null,
    };
  }

  const state = emptyState();

  const ui = {
    root: null,
    doc: null,
    onClose: null,
    summary: null,
    modes: null,
    viewModes: null,
    layoutModes: null,
    heading: null,
    nav: null,
    previousButton: null,
    nextButton: null,
    title: null,
    notice: null,
    success: null,
    body: null,
    refreshButton: null,
    timer: 0,
    successTimer: 0,
    onStorageChanged: null,
    help: null,
    getGlobalShortcutBindings: null,
    controller: null,
    ghost: null,
    cursorEl: null,
    cells: new Map(),
  };

  const dialogs = OneJobBookingDialog.create({
    doc: () => ui.doc,
    root: () => ui.root,
    session: () => currentSession(),
    fetchJson: (...args) => fetchJson(...args),
    portalOrigin: () => portalOrigin(),
    webAddress: () => state.webAddress,
    isPanel: () => true,
    closePanel: () => ui.onClose?.(),
    reload: () => load({ force: true }),
    showSuccess: (notice) => showSuccess(notice),
    ownCoworkerId: () => currentWeek()?.me?.id,
  });

  globalThis.OneJobWeekGridView = { mount, destroy };

  function mount(root, options = {}) {
    destroy();

    ui.root = root;
    ui.doc = root.ownerDocument;
    ui.onClose = typeof options.onClose === "function" ? options.onClose : null;
    ui.onScopeChange = typeof options.onScopeChange === "function" ? options.onScopeChange : null;
    ui.getGlobalShortcutBindings =
      typeof options.getGlobalShortcutBindings === "function" ? options.getGlobalShortcutBindings : () => [];
    state.scope = normalizeScope(options.scope);
    state.mode = state.scope?.resourceId ? "single" : "category";
    state.cursor = null;
    state.wantCursor = options.bookingCursor === true;
    state.requestedLayout = normalizeLayoutMode(options.layout);

    loadKeyLayout();
    root.classList.add("overview", "weekgrid", "is-panel");
    root.replaceChildren(buildShell());
    ui.help = K.mountHelp(root.getRootNode(), () => ({
      enabled: shortcutsEnabled(),
      bindings: shortcutsEnabled() ? shortcutBindings() : [],
    }));
    ui.help.button.classList.add("button", "button-icon");
    ui.refreshButton.parentElement.insertBefore(ui.help.button, ui.refreshButton.nextSibling);

    start();
    return {
      refresh: () => load({ force: true }),
      destroy,
      hasOpenModal: () => dialogs.hasOpenModal(),
      openHelp: () => ui.help?.open(),
      isHelpOpen: () => Boolean(ui.help?.isOpen()),
      handleShortcut,
      shortcutBindings,
      setScope,
      setLayoutMode,
      armBookingCursor,
      dismiss,
    };
  }

  function normalizeScope(scope) {
    if (!scope || typeof scope !== "object") return null;
    const type = String(scope.type || "");
    const group = String(scope.group || "");
    if (!type && !group) return null;
    const resourceId = scope.resourceId != null ? String(scope.resourceId) : "";
    const label = String(scope.label || group || type);
    return { type, group, resourceId, label, categoryLabel: String(scope.categoryLabel || label) };
  }

  /** Point the view at another resource or category without a page reload. */
  function setScope(scope) {
    const next = normalizeScope(scope);
    if (!next) return;
    const nextMode = next.resourceId ? "single" : "category";
    if (
      state.mode === nextMode &&
      state.scope?.type === next.type &&
      state.scope?.group === next.group &&
      state.scope?.resourceId === next.resourceId
    ) {
      return;
    }
    state.scope = next;
    ui.onScopeChange?.(next);
    state.mode = nextMode;
    state.notice = "";
    applyScope();
    buildModel();
    render();
  }

  function destroy() {
    dialogs.close();
    dialogs.reset();
    ui.help?.destroy();
    if (ui.timer) clearInterval(ui.timer);
    if (ui.successTimer) clearTimeout(ui.successTimer);
    if (ui.controller) ui.controller.abort();
    if (ui.onStorageChanged && typeof chrome?.storage?.onChanged?.removeListener === "function") {
      chrome.storage.onChanged.removeListener(ui.onStorageChanged);
    }
    if (ui.root) ui.root.replaceChildren();

    ui.root = null;
    ui.doc = null;
    ui.onClose = null;
    ui.summary = null;
    ui.modes = null;
    ui.viewModes = null;
    ui.layoutModes = null;
    ui.heading = null;
    ui.nav = null;
    ui.previousButton = null;
    ui.nextButton = null;
    ui.title = null;
    ui.notice = null;
    ui.success = null;
    ui.body = null;
    ui.aim = null;
    ui.refreshButton = null;
    ui.timer = 0;
    ui.successTimer = 0;
    ui.onStorageChanged = null;
    ui.help = null;
    ui.getGlobalShortcutBindings = null;
    ui.controller = null;
    ui.ghost = null;
    ui.cursorEl = null;
    ui.cells = new Map();

    Object.assign(state, emptyState());
  }

  /* ------------------------------------------------------------------ *
   * Markup
   * ------------------------------------------------------------------ */

  function el(tag, className, text) {
    const node = ui.doc.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function iconButton(label, text, onClick) {
    const button = el("button", "button button-icon", text);
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", onClick);
    return button;
  }

  function buildShell() {
    const fragment = ui.doc.createDocumentFragment();

    const header = el("header", "page-header");
    const heading = el("div", "page-heading");
    ui.heading = el("h1", null, weekCfg().label || "Caro Week View");
    heading.appendChild(ui.heading);
    ui.modes = el("div", "wg-modes");
    ui.modes.setAttribute("role", "group");
    ui.modes.setAttribute("aria-label", "Show");
    heading.appendChild(ui.modes);
    ui.summary = el("p", "summary", "Loading…");
    ui.summary.setAttribute("aria-live", "polite");
    heading.appendChild(ui.summary);

    const actions = el("div", "actions");

    ui.viewModes = el("div", "wg-modes");
    ui.viewModes.setAttribute("role", "group");
    ui.viewModes.setAttribute("aria-label", "Calendar view");
    for (const mode of ["week", "day"]) {
      const button = el("button", "wg-mode", mode === "week" ? "Week" : "Day");
      button.type = "button";
      button.dataset.viewMode = mode;
      button.setAttribute("aria-pressed", String(state.viewMode === mode));
      K.setHint(button, mode === "week" ? "w" : "d", `${mode === "week" ? "Week" : "Day"} view`);
      button.addEventListener("click", () => setViewMode(mode));
      ui.viewModes.appendChild(button);
    }

    ui.layoutModes = el("div", "wg-modes");
    ui.layoutModes.setAttribute("role", "group");
    ui.layoutModes.setAttribute("aria-label", "Time layout");
    for (const choice of layoutChoices()) {
      const button = el("button", "wg-mode", choice.label);
      button.type = "button";
      button.dataset.layoutMode = choice.id;
      button.title = choice.title;
      button.setAttribute("aria-pressed", String(layoutMode() === choice.id));
      K.setHint(button, choice.shortcut, `${choice.label} layout`);
      button.addEventListener("click", () => setLayoutMode(choice.id));
      ui.layoutModes.appendChild(button);
    }

    const nav = el("div", "wg-nav");
    ui.nav = nav;
    const today = el("button", "button", "Today");
    today.type = "button";
    today.addEventListener("click", () => {
      if (state.viewMode === "day") goToDay(0, true);
      else goToWeek(0, true);
    });
    K.setHint(today, "t", "Go to today");
    ui.title = el("span", "wg-title");
    ui.title.setAttribute("aria-live", "polite");
    ui.previousButton = iconButton("Previous period", "‹", () => moveDate(-1));
    ui.nextButton = iconButton("Next period", "›", () => moveDate(1));
    nav.append(
      ui.previousButton,
      ui.title,
      ui.nextButton,
      today,
    );
    actions.appendChild(ui.layoutModes);
    actions.appendChild(ui.viewModes);
    actions.appendChild(nav);

    ui.refreshButton = el("button", "button", "Refresh");
    ui.refreshButton.type = "button";
    ui.refreshButton.addEventListener("click", () => load({ force: true }));
    actions.appendChild(ui.refreshButton);

    actions.appendChild(iconButton("Close week view", "×", () => ui.onClose?.()));

    header.append(heading, actions);

    const main = el("main");
    ui.notice = el("div", "notice");
    ui.notice.hidden = true;
    ui.notice.setAttribute("role", "status");
    ui.success = el("div", "notice success");
    ui.success.hidden = true;
    ui.success.setAttribute("role", "status");
    ui.aim = el("div", "wg-aim");
    ui.aim.hidden = true;
    ui.aim.setAttribute("role", "status");
    ui.body = el("div", "wg-body");
    main.append(ui.notice, ui.success, ui.aim, ui.body);

    fragment.append(header, main);
    return fragment;
  }

  /* ------------------------------------------------------------------ *
   * Data
   * ------------------------------------------------------------------ */

  async function start() {
    let pins;
    [state.session, state.cachedGroups, state.settings, pins] = await Promise.all([
      get(cfg.storageKeys.session),
      get(cfg.storageKeys.groups),
      get(cfg.storageKeys.settings),
      get(cfg.storageKeys.pins),
    ]);
    if (!ui.root) return;

    if (state.requestedLayout) {
      const requestedLayout = state.requestedLayout;
      const current = state.settings && typeof state.settings === "object" ? state.settings : {};
      state.requestedLayout = "";
      if (current.weekGridLayout !== requestedLayout) {
        state.settings = { ...current, weekGridLayout: requestedLayout };
        chrome.storage.local.set({ [cfg.storageKeys.settings]: state.settings });
      }
    }

    state.pins = O.normalizePins(pins);
    state.allResources = Array.isArray(state.cachedGroups?.resources) ? state.cachedGroups.resources : [];
    applyScope();
    state.webAddress = state.session?.webAddress || cfg.portal.webAddress;
    state.origin = state.session?.origin || cfg.portal.origin;

    ui.onStorageChanged = onStorageChanged;
    chrome.storage.onChanged.addListener(onStorageChanged);

    render();
    await load();
    if (!ui.root) return;

    ui.timer = setInterval(() => {
      if (!ui.doc.hidden && !state.loading && !dialogs.hasOpenModal()) load();
    }, Number(weekCfg().refreshMs) || 60 * 1000);
  }

  function onStorageChanged(changes, area) {
    if (area !== "local" || !ui.root) return;
    if (changes[cfg.storageKeys.session]) {
      state.session = changes[cfg.storageKeys.session].newValue || null;
      state.webAddress = state.session?.webAddress || cfg.portal.webAddress;
      state.origin = state.session?.origin || cfg.portal.origin;
      state.weeks = {};
      dialogs.reset();
      load();
    }
    if (changes[cfg.storageKeys.settings]) {
      const hadMachineColors = state.settings?.machineColors !== false;
      const hadLayout = layoutMode();
      state.settings = changes[cfg.storageKeys.settings].newValue || null;
      const hasMachineColors = state.settings?.machineColors !== false;
      let shouldRender = hadMachineColors !== hasMachineColors || hadLayout !== layoutMode();
      if (!eventsEnabled() && state.events.length) {
        state.events = [];
        state.eventsStatus = "idle";
        buildModel();
        shouldRender = true;
      }
      if (shouldRender) render();
    }
  }

  /** The resources a mode shows, from the whole published list. */
  function resourcesFor(mode, resources) {
    const list = Array.isArray(resources) ? resources.filter(Boolean) : [];
    const scope = state.scope;
    if (!scope) return list;
    if (mode === "single") return list.filter((resource) => resource.id === scope.resourceId);
    if (mode === "mine") {
      const entry = currentWeek();
      const ids = W.ownedResourceIds(entry?.records, { mine: entry?.mine, me: entry?.me });
      return list.filter((resource) => ids.has(resource.id));
    }
    if (mode === "pinned") {
      const ids = new Set(
        state.pins.filter((pin) => !pin.type || !scope.type || pin.type === scope.type).map((pin) => pin.id),
      );
      return list.filter((resource) => ids.has(resource.id) && (!scope.type || resource.type === scope.type));
    }
    if (mode.startsWith("cat:")) {
      const other = otherCategories().find((entry) => entry.id === mode);
      return other ? S.filterResources(list, { type: other.type, group: other.group }) : [];
    }
    return S.filterResources(list, { type: scope.type, group: scope.group });
  }

  /**
   * The other categories the member has pins in (a laser is open, a CNC is
   * pinned): one extra mode each, showing that whole category.
   */
  function otherCategories() {
    const scope = state.scope;
    if (!scope) return [];
    const seen = new Set([`${scope.type}|${scope.group}`]);
    const result = [];
    for (const pin of state.pins) {
      // The published list is current; the pin's own group may be stale.
      const live = state.allResources.find((resource) => resource && resource.id === pin.id);
      const type = live?.type || pin.type || scope.type;
      const group = live ? live.group : pin.group;
      const key = `${type}|${group}`;
      if (!group || seen.has(key) || (!scope.group && type === scope.type)) continue;
      seen.add(key);
      result.push({
        id: `cat:${result.length}`,
        type,
        group,
        label: G.displayGroupName(group, cfg.nav.stripGroupPrefix) || G.typeLabel(type),
      });
    }
    return result.filter((entry) => S.filterResources(state.allResources, entry).length);
  }

  /** Modes worth offering: a pinned-origin view, the pins of the type, the category. */
  function availableModes() {
    const scope = state.scope;
    if (!scope) return [];
    const modes = [];
    if (scope.resourceId) modes.push({ id: "single", label: scope.label });
    if (resourcesFor("pinned", state.allResources).length > (scope.resourceId ? 1 : 0)) {
      modes.push({ id: "pinned", label: "Pinned" });
    }
    modes.push({ id: "category", label: scope.categoryLabel });
    for (const other of otherCategories()) modes.push({ id: other.id, label: other.label });
    modes.push({ id: "mine", label: "My bookings" });
    return modes;
  }

  function applyScope() {
    let modes = availableModes();
    if (!modes.some((mode) => mode.id === state.mode)) state.mode = modes[0]?.id || "category";
    state.resources = scopedResources(state.allResources);
  }

  function setMode(mode) {
    if (mode === state.mode) return;
    state.mode = mode;
    state.notice = "";
    applyScope();
    buildModel();
    render();
  }

  /** Switch the time-axis layout without rebuilding the data path; the same model drives both. */
  function setLayoutMode(mode) {
    const next = normalizeLayoutMode(mode) || "vertical";
    state.requestedLayout = "";
    if (next === layoutMode()) return;
    // Read at click time: the mount-time settings read can still be in flight,
    // and writing only the layout would drop the member's other preferences.
    chrome.storage.local.get([cfg.storageKeys.settings], (result) => {
      if (!ui.root) return;
      const current = result?.[cfg.storageKeys.settings];
      state.settings = {
        ...(current && typeof current === "object" ? current : state.settings || {}),
        weekGridLayout: next,
      };
      chrome.storage.local.set({ [cfg.storageKeys.settings]: state.settings });
      render();
    });
  }

  function scopedResources(resources) {
    const seen = new Set();
    return resourcesFor(state.mode, resources)
      .filter((resource) => !seen.has(resource.id) && seen.add(resource.id))
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" }));
  }

  function currentSession() {
    const session = state.session;
    if (!session || !session.accessToken) return { status: "missing" };
    if (typeof session.expiresAt === "number" && session.expiresAt > 0 && session.expiresAt <= Date.now()) {
      return { status: "expired" };
    }
    return {
      status: "ok",
      token: session.accessToken,
      webAddress: session.webAddress || cfg.portal.webAddress,
    };
  }

  function portalOrigin() {
    const origin = ui.doc?.defaultView?.location?.origin;
    if (origin && origin !== "null") return origin;
    return state.origin || cfg.portal.origin;
  }

  function weekStart() {
    const offset = state.viewMode === "day"
      ? Math.floor((weekdayIndex() + state.dayOffset) / 7)
      : state.weekOffset;
    return W.weekRange(new Date(), offset).start;
  }

  function weekdayIndex(date = new Date()) {
    return (date.getDay() + 6) % 7;
  }

  function selectedDay() {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + state.dayOffset);
    return date;
  }

  function dayKey(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  }

  function setViewMode(mode) {
    if (mode === state.viewMode) return;
    const scroll = ui.body?.querySelector(".wg-scroll");
    if (scroll) scroll.scrollLeft = 0;
    const weekday = weekdayIndex();
    if (mode === "day") {
      state.dayOffset = state.weekOffset === 0 ? 0 : state.weekOffset * 7 - weekday;
    } else {
      state.weekOffset = Math.floor((weekday + state.dayOffset) / 7);
    }
    state.viewMode = mode === "day" ? "day" : "week";
    state.notice = "";
    buildModel();
    render();
    load();
  }

  function moveDate(delta) {
    if (state.viewMode === "day") goToDay(state.dayOffset + delta);
    else goToWeek(state.weekOffset + delta);
  }

  function goToDay(offset, reload = false) {
    if (state.viewMode === "day" && offset === state.dayOffset && !reload) return;
    state.viewMode = "day";
    state.dayOffset = offset;
    state.notice = "";
    buildModel();
    render();
    load();
  }

  function currentWeek() {
    return state.weeks[weekStart().getTime()] || null;
  }

  function goToWeek(offset, reload = false) {
    if (state.viewMode === "week" && offset === state.weekOffset && !reload) return;
    state.viewMode = "week";
    state.weekOffset = offset;
    state.notice = "";
    buildModel();
    render();
    load();
  }

  function isStale(entry) {
    return !entry || Date.now() - entry.fetchedAt > (Number(weekCfg().cacheTtlMs) || 30 * 1000);
  }

  async function load({ force = false } = {}) {
    if (!ui.root) return;
    if (ui.controller) ui.controller.abort();
    const controller = new AbortController();
    ui.controller = controller;

    const session = currentSession();
    state.error = null;
    state.resourcesError = null;
    if (session.status !== "ok") {
      state.loading = false;
      state.model = null;
      render();
      return;
    }

    const start = weekStart();
    const key = start.getTime();
    const needsWeek = force || isStale(state.weeks[key]);
    const needsResourceDetails =
      force || !state.allResources.length || state.allResources.some((resource) => !Number.isFinite(resource.allocation));
    state.loading = needsWeek || needsResourceDetails;
    buildModel();
    render();

    try {
      await Promise.all([
        needsResourceDetails ? loadResources(session, controller) : Promise.resolve(),
        needsWeek ? loadWeek(session, start, controller) : Promise.resolve(),
        loadEvents(),
        state.linksLoaded && !force ? Promise.resolve() : loadLinks(session, controller),
      ]);
      if (!ui.root || controller.signal.aborted) return;
      state.updatedAt = new Date();
    } catch (error) {
      if (controller.signal.aborted) return;
      state.error = error;
    }
    if (!ui.root || controller.signal.aborted) return;
    state.loading = false;
    buildModel();
    render();
  }

  async function loadResources(session, controller) {
    try {
      const url = `${U.apiBaseUrl(session.webAddress)}${cfg.api.resourcesPath}`;
      const payload = await fetchJson(session, url, { signal: controller.signal });
      const allocationById = new Map(
        G.resourcesFromPayload(payload)
          .filter((resource) => resource && resource.Id != null)
          .map((resource) => [String(resource.Id), Number(resource.Allocation)]),
      );
      const resources = G.resourceListFromPayload(payload).map((resource) => {
        const allocation = allocationById.get(resource.id);
        return {
          ...resource,
          allocation: Number.isFinite(allocation) && allocation > 0 ? Math.floor(allocation) : 1,
        };
      });
      if (!resources.length) throw new Error("The portal returned no published resources.");
      state.allResources = resources;
      applyScope();
    } catch (error) {
      if (controller.signal.aborted) return;
      state.resourcesError = error;
      if (!state.resources.length && Array.isArray(state.cachedGroups?.resources)) {
        state.allResources = state.cachedGroups.resources;
        applyScope();
      }
    }
  }

  /**
   * `LinkedResourceIds` lives on `/api/spaces/resources` — the published
   * details endpoint omits it. A failure just leaves the links map empty:
   * events on a linked resource then stay on their own column, as before.
   */
  async function loadLinks(session, controller) {
    try {
      const links = await fetchLinkedResources(session, controller);
      if (controller.signal.aborted) return;
      state.links = links;
      state.linksLoaded = true;
    } catch {
      if (!controller.signal.aborted) state.linksLoaded = true;
    }
  }

  async function fetchLinkedResources(session, controller) {
    const base = U.apiBaseUrl(session.webAddress);
    const records = [];
    for (let page = 1; page <= 5; page += 1) {
      const params = new URLSearchParams({ size: "200", page: String(page) });
      const payload = await fetchJson(session, `${base}/api/spaces/resources?${params}`, {
        signal: controller.signal,
      });
      if (!Array.isArray(payload?.Records) || !payload.Records.length) break;
      records.push(...payload.Records);
      if (!payload.HasNextPage) break;
    }
    return G.linkedResourceIds({ Records: records });
  }

  async function loadWeek(session, start, controller) {
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    const base = U.apiBaseUrl(session.webAddress);
    const params = new URLSearchParams({ start: O.toPortalIso(start), end: O.toPortalIso(end) });
    const bookingParams = new URLSearchParams(params);
    bookingParams.set("showAll", "");
    // Without this the feed carries no `event: true` records at all, so the
    // merged-reserved fallback below never saw a workshop the events endpoint
    // does not echo.
    bookingParams.set("includeEventBlocks", "true");

    const [bookings, reserved, mine] = await Promise.allSettled([
      fetchJson(session, `${base}/en/bookings/fullCalendarBookings?${bookingParams}`, {
        signal: controller.signal,
      }),
      fetchJson(session, `${base}/en/bookings/fullCalendarEvents?${params}`, { signal: controller.signal }),
      fetchMine(session, start, end, controller),
    ]);
    if (controller.signal.aborted) return;

    if (bookings.status === "rejected") throw bookings.reason;
    if (!Array.isArray(bookings.value)) throw new Error("Unexpected calendar response.");

    const entry = {
      fetchedAt: Date.now(),
      records: S.normalizeRecords(bookings.value, O.parseTimestamp, { perResource: true }),
      reserved: mergedReserved(reserved.status === "fulfilled" ? reserved.value : [], bookings.value),
      mine: mine.status === "fulfilled" ? mine.value.mine : [],
      me: mine.status === "fulfilled" ? mine.value.me : currentWeek()?.me || null,
    };
    state.weeks[start.getTime()] = entry;
  }

  /**
   * Workshop events arrive twice — `fullCalendarEvents` and `event: true`
   * copies inside the bookings feed, which the record normaliser drops. Merge
   * both keyed by resource and span: the events feed can miss one the portal
   * still draws on the machine's column.
   */
  function mergedReserved(eventsPayload, bookingsPayload) {
    const merged = new Map();
    const bookingsEvents = (Array.isArray(bookingsPayload) ? bookingsPayload : [])
      .filter((record) => record?.event === true);
    for (const item of [...reservedFrom(eventsPayload), ...reservedFrom(bookingsEvents)]) {
      const key = `${item.resourceId}|${item.start}|${item.end}`;
      const existing = merged.get(key);
      // The events feed names the workshop; a bookings-feed copy of the same
      // span on the same resource only repeats the machine's name.
      if (existing && !(existing.genericName && !item.genericName)) continue;
      merged.set(key, item);
    }
    return [...merged.values()];
  }

  function reservedFrom(payload) {
    return (Array.isArray(payload) ? payload : [])
      .filter((record) => record && record.resourceId != null && String(record.resourceId) !== "0")
      .map((record) => {
        const from = O.parseTimestamp(record.start);
        const to = O.parseTimestamp(record.end);
        if (!from || !to) return null;
        // The `event: true` copies in the bookings feed repeat the machine's
        // name as their title; the portal draws them as a plain "Event" block.
        const title = String(record.title || "").trim();
        const resourceName = String(record.resourceName || "").trim();
        const genericName = !title || title === resourceName;
        return {
          resourceId: String(record.resourceId),
          start: from.stamp,
          end: to.stamp,
          name: genericName ? "Event" : title,
          genericName,
        };
      })
      .filter(Boolean);
  }

  /**
   * `/api/public/bookings/my` lists only active bookings, so it also tells the
   * grid who the member is (the first record that names its coworker) to
   * recognise finished bookings in the calendar feed.
   */
  async function fetchMine(session, start, end, controller) {
    const base = U.apiBaseUrl(session.webAddress);
    const records = [];
    for (let page = 1; page <= 5; page += 1) {
      const params = new URLSearchParams({
        from_Booking_FromTime: O.toQueryTimestamp(start),
        to_Booking_FromTime: O.toQueryTimestamp(end),
        orderBy: "FromTime",
        dir: "0",
        size: "100",
        page: String(page),
      });
      const payload = await fetchJson(session, `${base}/api/public/bookings/my?${params}`, {
        signal: controller.signal,
      });
      if (!Array.isArray(payload?.Records)) break;
      records.push(...payload.Records);
      if (!payload.HasNextPage) break;
    }

    const own = records.filter((record) => record && record.Cancelled !== true);
    const mine = own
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
    const me = who
      ? {
          id: who.CoworkerId != null ? String(who.CoworkerId) : "",
          name: String(who.CoworkerFullName || "").trim(),
        }
      : null;
    return { mine, me };
  }

  /** Luma events follow the overview's *Luma events* switch. */
  function eventsEnabled() {
    if (!cfg.luma?.source || !chrome?.runtime?.sendMessage) return false;
    if (cfg.portal?.origin && String(portalOrigin()).replace(/\/+$/, "") !== cfg.portal.origin) return false;
    return state.settings && typeof state.settings.lumaEvents === "boolean"
      ? state.settings.lumaEvents
      : cfg.luma.enabled !== false;
  }

  async function loadEvents() {
    if (!eventsEnabled() || state.eventsStatus !== "idle") return;
    state.eventsStatus = "loading";
    try {
      const response = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "onejob:luma-events" }, (value) => {
          void chrome.runtime.lastError;
          resolve(value);
        });
      });
      state.eventsStatus = "ready";
      if (!response?.ok) return;
      state.events = (response.entries || [])
        .map((entry) => O.normalizeLumaEvent(entry))
        .filter(Boolean)
        .map((event) => ({ start: event.stamp, end: event.endStamp, name: event.coworker }));
    } catch {
      state.eventsStatus = "ready";
    }
  }

  async function fetchJson(session, url, options = {}) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) abort();
      else options.signal.addEventListener("abort", abort);
    }

    const timeout = setTimeout(() => controller.abort(), cfg.api.timeoutMs || 15000);
    try {
      const response = await fetch(url, {
        method: options.method || "GET",
        credentials: "omit",
        signal: controller.signal,
        body: options.body,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${session.token}`,
          "x-nx-app-name": "portal",
          "X-Use-Timezone": "true",
          ...(options.headers || {}),
        },
      });

      if (response.status === 401 || response.status === 403) {
        const error = new Error("Your portal session expired.");
        error.code = "session-expired";
        throw error;
      }

      if (options.allowErrorBody) {
        const text = await response.text();
        let data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
        return { status: response.status, data };
      }

      if (!response.ok) throw new Error(`The portal returned HTTP ${response.status}.`);
      return await response.json();
    } catch (error) {
      if (error.name === "AbortError") {
        if (!options.signal?.aborted) throw new Error("The request timed out.");
        const aborted = new Error("The request was cancelled.");
        aborted.code = "aborted";
        throw aborted;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener("abort", abort);
    }
  }

  function get(key) {
    return new Promise((resolve) => chrome.storage.local.get([key], (result) => resolve(result[key])));
  }

  /* ------------------------------------------------------------------ *
   * Model
   * ------------------------------------------------------------------ */

  function buildModel() {
    state.resources = scopedResources(state.allResources);
    if (!state.resources.length) {
      state.model = null;
      return;
    }
    const entry = currentWeek();
    state.model = W.weekGrid(entry?.records || [], state.resources, {
      weekStart: weekStart(),
      hourFrom: weekCfg().hourFrom,
      hourTo: weekCfg().hourTo,
      mine: entry?.mine || [],
      me: entry?.me || null,
      events: eventsEnabled() ? state.events : [],
      reserved: entry?.reserved || [],
      links: state.links,
    });
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */

  function render() {
    if (!ui.root) return;
    const session = currentSession();
    const start = weekStart();
    const dayView = state.viewMode === "day";

    ui.refreshButton.disabled = state.loading;
    ui.refreshButton.textContent = state.loading ? "Refreshing…" : "Refresh";
    ui.heading.textContent = dayView && !isHorizontal() ? "Day view" : layoutViewLabel();
    ui.nav.setAttribute("aria-label", dayView ? "Day" : "Week");
    ui.previousButton.title = dayView ? "Previous day" : "Previous week";
    ui.previousButton.setAttribute("aria-label", ui.previousButton.title);
    ui.nextButton.title = dayView ? "Next day" : "Next week";
    ui.nextButton.setAttribute("aria-label", ui.nextButton.title);
    ui.title.textContent = dayView ? DAY_TITLE.format(selectedDay()) : W.weekTitle(start);
    for (const button of ui.viewModes.children) {
      button.setAttribute("aria-pressed", String(button.dataset.viewMode === state.viewMode));
    }
    for (const button of ui.layoutModes.children) {
      button.setAttribute("aria-pressed", String(button.dataset.layoutMode === layoutMode()));
    }
    renderModes();
    ui.summary.textContent = summaryText(session);

    renderNotice(session);
    renderSuccess();
    renderBody(session);
    if (state.wantCursor && state.model?.days?.length) {
      state.wantCursor = false;
      armBookingCursor();
    }
  }

  function renderModes() {
    const modes = availableModes();
    ui.modes.replaceChildren();
    if (modes.length < 2) {
      if (modes[0]) ui.modes.appendChild(el("span", "wg-scope", modes[0].label));
      return;
    }
    for (const mode of modes) {
      const button = el("button", "wg-mode", mode.label);
      button.type = "button";
      button.dataset.shortcutLabel = mode.label;
      button.dataset.shortcutPreferred = modeShortcut(mode);
      button.setAttribute("aria-pressed", String(mode.id === state.mode));
      button.addEventListener("click", () => setMode(mode.id));
      ui.modes.appendChild(button);
    }
    K.assignShortcuts(ui.modes.querySelectorAll(".wg-mode"));
  }

  function shortcutsEnabled() {
    return state.settings?.singleKeyShortcuts !== false && cfg.keyboardShortcuts?.enabled !== false;
  }

  /**
   * Preferred shortcut for a scope mode. The category mode would like `g` but
   * that is the radar's global key, so `assignShortcuts` hands it the next
   * free letter instead.
   */
  function modeShortcut(mode) {
    const preferred = { single: "i", pinned: "p", category: "g", mine: "m" }[mode.id] || "";
    return preferred && !K.GLOBAL_KEYS.has(preferred) ? preferred : "";
  }

  function shortcutBindings() {
    if (!shortcutsEnabled()) return [];
    const hints = K.collectHints(ui.root);
    const hintedKeys = new Set(hints.map((hint) => String(hint.key || "").toLowerCase()));
    const duplicateGlobalKeys = new Set(["y"]);
    const globals = (ui.getGlobalShortcutBindings?.() || []).filter((binding) => {
      const key = String(binding.key || "").toLowerCase();
      return !hintedKeys.has(key) || !duplicateGlobalKeys.has(key);
    });
    return [
      ...globals,
      { key: ",", label: "Previous day or week" },
      { key: ".", label: "Next day or week" },
      ...(state.cursor
        ? [
            { key: "←→", label: isHorizontal() ? "Move the slot in time" : "Move the slot between machines" },
            { key: "↑↓", label: isHorizontal() ? "Move the slot between machines" : "Move the slot in time" },
            { key: "+−", label: "Make the slot longer or shorter" },
            { key: "⇧+−", label: "The same in hour steps" },
            { key: "↵", label: "Book the aimed slot" },
            { key: "esc", label: "Put the slot cursor away" },
          ]
        : [{ key: "b", label: "Aim a slot to book" }]),
      ...hints,
    ];
  }

  function handleShortcut(event) {
    if (
      !ui.root ||
      !shortcutsEnabled() ||
      K.isEditableEvent(event) ||
      K.isHelpDialog(event) ||
      dialogs.hasOpenModal()
    ) {
      return false;
    }

    if (state.cursor) {
      const key = String(event.key || "");
      const bare = !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
      // Arrows repeat so the slot can be scanned without lifting the key.
      if (bare && (key === "ArrowUp" || key === "ArrowDown")) {
        event.preventDefault();
        const direction = key === "ArrowUp" ? -1 : 1;
        if (isHorizontal()) moveCursor(direction, 0);
        else moveCursor(0, direction);
        return true;
      }
      if (bare && (key === "ArrowLeft" || key === "ArrowRight")) {
        event.preventDefault();
        const direction = key === "ArrowLeft" ? -1 : 1;
        if (isHorizontal()) moveCursor(0, direction);
        else moveCursor(direction, 0);
        return true;
      }
      // `+`/`_` arrive with Shift on most layouts, so only command keys are
      // excluded; Shift selects the hour step, the bare key the snap step.
      const noCommand = !event.altKey && !event.ctrlKey && !event.metaKey;
      const grow = key === "+" || key === "=" || growCodes?.has(event.code);
      const shrink = key === "-" || key === "_" || shrinkCodes?.has(event.code);
      if (noCommand && (grow || shrink)) {
        event.preventDefault();
        resizeCursor(shrink ? -1 : 1, { hours: event.shiftKey });
        return true;
      }
      if (K.matches(event, "enter")) {
        event.preventDefault();
        activateCursor();
        return true;
      }
    }

    if (K.matches(event, "b")) {
      event.preventDefault();
      armBookingCursor();
      return true;
    }
    if (K.matches(event, ",")) {
      event.preventDefault();
      moveDate(-1);
      return true;
    }
    if (K.matches(event, ".")) {
      event.preventDefault();
      moveDate(1);
      return true;
    }
    if (K.matches(event, "d")) {
      event.preventDefault();
      setViewMode("day");
      return true;
    }
    if (K.matches(event, "w")) {
      event.preventDefault();
      setViewMode("week");
      return true;
    }

    const key = String(event.key || "").toLowerCase();
    const button = [...ui.root.querySelectorAll("[data-onejob-shortcut]")]
      .find((candidate) => candidate.dataset.onejobShortcut === key);
    if (!button || event.repeat) return false;
    event.preventDefault();
    button.click();
    return true;
  }

  function summaryText(session) {
    if (session.status !== "ok") return "Not connected";
    const count = state.resources.length;
    const noun = count === 1 ? "resource" : "resources";
    const updated = state.updatedAt
      ? ` · updated ${state.updatedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}`
      : "";
    return state.loading && !state.model ? "Loading…" : `${count} ${noun}${updated}`;
  }

  function renderNotice(session) {
    let message = "";
    if (session.status !== "ok") {
      message =
        session.status === "expired"
          ? "Your portal session expired. Reload the portal to sign in again."
          : "Open the members portal while signed in so this view can read your bookings.";
    } else if (state.error) {
      message =
        state.error.code === "session-expired"
          ? state.error.message
          : `Couldn't load bookings: ${state.error.message || "unknown error"}`;
    } else if (state.notice) {
      message = state.notice;
    } else if (state.resourcesError && !state.resources.length) {
      message = `Couldn't load the resource list: ${state.resourcesError.message || "unknown error"}`;
    } else if (state.resourcesError && state.allResources.some((resource) => !Number.isFinite(resource.allocation))) {
      message = "Couldn't load resource capacity; multi-unit availability may be incomplete. Try Refresh.";
    }
    ui.notice.hidden = !message;
    ui.notice.textContent = message;
  }

  function renderSuccess() {
    ui.success.hidden = !state.success;
    ui.success.replaceChildren();
    if (!state.success) return;

    const heading = el("h2", null, state.success.title || "Booking created");
    const text = el("p", null, state.success.message || "");
    if (state.success.href) {
      text.append(" ");
      const link = el("a", null, state.success.linkLabel || "Open in the portal ↗");
      link.href = state.success.href;
      link.target = "_blank";
      link.rel = "noopener";
      text.append(link);
    }
    ui.success.append(heading, text);
  }

  function showSuccess(success) {
    state.success = success;
    renderSuccess();
    if (ui.successTimer) clearTimeout(ui.successTimer);
    ui.successTimer = setTimeout(() => {
      if (!ui.root) return;
      ui.successTimer = 0;
      state.success = null;
      renderSuccess();
    }, SUCCESS_MS);
  }

  function renderBody(session) {
    ui.cells = new Map();
    ui.ghost = null;
    const previous = ui.body.querySelector(".wg-scroll");
    const scrollTop = previous ? previous.scrollTop : 0;
    const scrollLeft = previous ? previous.scrollLeft : 0;
    ui.body.replaceChildren();

    if (session.status !== "ok") return;
    if (!state.model) {
      ui.body.appendChild(
        el(
          "p",
          "stats-loading",
          state.loading
            ? "Loading…"
            : state.mode === "mine"
              ? "You have no bookings this week."
              : "No bookable resources found for this category.",
        ),
      );
      return;
    }

    const model = state.model;
    const count = model.resources.length;
    const days = visibleDayObjects(model);
    const colorsEnabled = state.settings?.machineColors !== false;
    const colors = colorsEnabled ? W.machineColorMap(state.allResources) : null;
    const scroll = el("div", "wg-scroll");
    scroll.style.setProperty("--wg-count", String(count));
    scroll.style.setProperty("--wg-days", String(days.length));
    scroll.style.setProperty(
      "--wg-units",
      String(Math.max(
        1,
        ...days.map((day) => day.columns.reduce((sum, column) => sum + column.visibleLanes, 0)),
      )),
    );
    // Tall enough for the longest name, so "Prusa - MK4 Enclosure 1" and "… 2"
    // do not both end up as "Prusa - MK4 Enc…".
    const longest = model.resources.reduce((max, resource) => Math.max(max, resource.name.length), 0);
    scroll.style.setProperty("--wg-names", `${Math.min(14, Math.max(6.5, 1 + longest * 0.42)).toFixed(1)}rem`);
    if (count === 1) scroll.classList.add("is-single");
    if (count <= 2) scroll.classList.add("is-wide");
    if (isHorizontal()) scroll.classList.add("is-horizontal");
    if (colorsEnabled) scroll.classList.add("has-machine-colors");
    scroll.style.setProperty("--wg-hours", String(model.hourTo - model.hourFrom));
    if (state.loading) scroll.classList.add("is-loading");

    const grid = isHorizontal()
      ? horizontalGrid(days, model, colors)
      : verticalGrid(days, model, colors);
    scroll.appendChild(grid);
    ui.body.appendChild(scroll);
    scroll.scrollTop = scrollTop;
    scroll.scrollLeft = scrollLeft;

    const hint = el(
      "p",
      "wg-hint",
      `Click free space to book, or one of your own bookings to cancel it.${
        shortcutsEnabled() ? " Press B to aim a slot — arrows move it, +/− resizes, Enter books." : ""
      }${
        model.resources.some((resource) => resource.allocation > 1)
          ? " Each day shows peak concurrent usage plus one spare lane where capacity permits; lanes are shared capacity, not numbered physical machines."
          : ""
      }`,
    );
    ui.body.appendChild(hint);
    updateCursorEl();
  }

  function verticalGrid(days, model, colors) {
    const grid = el("div", "wg");
    const head = el("div", "wg-head");
    head.appendChild(el("div", "wg-corner"));
    for (const day of days) head.appendChild(dayHeader(day, model, colors));

    const body = el("div", "wg-cols");
    body.appendChild(axis(model));
    for (const day of days) body.appendChild(dayColumns(day, model, colors));

    grid.append(head, body);
    return grid;
  }

  /**
   * The Yannik Kiosk layout is the Caro grid transposed: the same day/resource
   * model and capacity lanes, with time on the shared horizontal axis.
   */
  function horizontalGrid(days, model, colors) {
    const grid = el("div", "wg wg-horizontal");
    const head = el("div", "wg-h-head");
    head.append(el("div", "wg-h-corner"), horizontalAxis(model));

    const body = el("div", "wg-h-days");
    for (const day of days) body.appendChild(horizontalDay(day, model, colors));
    grid.append(head, body);
    return grid;
  }

  function horizontalAxis(model) {
    const node = el("div", "wg-h-axis");
    for (const hour of model.hours) node.appendChild(el("span", "wg-h-hour", hour.label));
    return node;
  }

  function capacityInfo(resource, visibleLanes) {
    const capacity = Number(resource.allocation) > 1 ? Math.floor(Number(resource.allocation)) : 1;
    const laneLabel = visibleLanes === 1 ? "lane" : "lanes";
    return {
      capacity,
      title: capacity > 1
        ? `${resource.name} · ${capacity} bookable units · showing ${visibleLanes} ${laneLabel} (peak usage plus spare where capacity permits)`
        : resource.name,
      text: capacity > 1 ? `${resource.name} · ${capacity} units` : resource.name,
    };
  }

  function horizontalDay(day, model, colors) {
    const node = el("section", `wg-hday ${dayClasses(day)}`.trim());
    const head = el("div", "wg-hdayhead");
    const title = el("div", "wg-hdaytitle");
    title.append(
      el("span", "wg-weekday", WEEKDAY.format(day.date)),
      el("span", "wg-date", DAY_NUMBER.format(day.date)),
    );
    head.append(title, el("div", "wg-hdayfill"));
    node.appendChild(head);

    for (const [index, column] of day.columns.entries()) {
      const resource = model.resources[index];
      const visibleLanes = column?.visibleLanes || 1;
      const row = el("div", "wg-hrow");
      row.style.setProperty("--wg-lanes", visibleLanes);

      const name = el("div", "wg-hname");
      const info = capacityInfo(resource, visibleLanes);
      name.title = info.title;
      name.append(el("span", null, info.text));
      applyMachineColor(name, resource.id, colors);

      const cell = resourceCell(day, column, colors, "wg-col wg-hcell");
      const overlays = day.events.map(eventBand);
      if (day.isToday) {
        const position = nowPosition(day, model);
        if (position != null) overlays.push(nowMarker(position));
      }
      if (overlays.length) cell.prepend(...overlays);

      row.append(name, cell);
      node.appendChild(row);
    }
    return node;
  }

  /** The day objects the grid is showing, in display order. */
  function visibleDayObjects(model) {
    if (!model) return [];
    if (state.viewMode !== "day") return W.visibleDays(model.days);
    const key = dayKey(selectedDay());
    return model.days.filter((day) => day.key === key);
  }

  function dayClasses(day) {
    return [day.isToday ? "is-today" : "", day.isWeekend ? "is-weekend" : "", day.isPast ? "is-past" : ""]
      .filter(Boolean)
      .join(" ");
  }

  function dayHeader(day, model, colors) {
    const node = el("div", `wg-dayhead ${dayClasses(day)}`.trim());
    const label = el("div", "wg-daylabel");
    label.append(el("span", "wg-weekday", WEEKDAY.format(day.date)), el("span", "wg-date", DAY_NUMBER.format(day.date)));
    node.appendChild(label);

    const names = el("div", "wg-names");
    names.style.gridTemplateColumns = resourceTracks(day.columns);
    for (const [index, resource] of model.resources.entries()) {
      const column = day.columns[index];
      const visibleLanes = column?.visibleLanes || 1;
      const name = el("span", "wg-name");
      const info = capacityInfo(resource, visibleLanes);
      name.title = info.title;
      name.append(el("span", null, info.text));
      applyMachineColor(name, resource.id, colors);
      names.appendChild(name);
    }
    node.appendChild(names);
    return node;
  }

  function axis(model) {
    const node = el("div", "wg-axis");
    for (const hour of model.hours) {
      const label = el("span", "wg-hour", hour.label);
      node.appendChild(label);
    }
    return node;
  }

  function dayColumns(day, model, colors) {
    const node = el("div", `wg-day ${dayClasses(day)}`.trim());
    node.style.gridTemplateColumns = resourceTracks(day.columns);

    for (const event of day.events) node.appendChild(eventBand(event));

    for (const column of day.columns) node.appendChild(resourceCell(day, column, colors));

    if (day.isToday) {
      const position = nowPosition(day, model);
      if (position != null) node.appendChild(nowMarker(position));
    }
    return node;
  }

  function eventBand(event) {
    const band = el("div", "wg-event");
    if (isHorizontal()) {
      band.style.left = `${event.top}%`;
      band.style.width = `${event.height}%`;
    } else {
      band.style.top = `${event.top}%`;
      band.style.height = `${event.height}%`;
    }
    band.title = W.eventTooltip(event);
    return band;
  }

  function nowMarker(position) {
    const line = el("div", "wg-now");
    if (isHorizontal()) line.style.left = `${position}%`;
    else line.style.top = `${position}%`;
    return line;
  }

  /** One resource/day cell; orientation only decides which axis lanes and time use. */
  function resourceCell(day, column, colors, className = "wg-col") {
    const cell = el("div", className);
    cell.dataset.resourceId = column.resourceId;
    if (column.visibleLanes > 1) {
      cell.classList.add("has-capacity");
      cell.style.setProperty("--wg-capacity", column.visibleLanes);
      for (let lane = 1; lane < column.visibleLanes; lane += 1) {
        const divider = el("span", "wg-capacity-divider");
        if (isHorizontal()) divider.style.top = `${(lane / column.visibleLanes) * 100}%`;
        else divider.style.left = `${(lane / column.visibleLanes) * 100}%`;
        cell.appendChild(divider);
      }
    }
    applyMachineColor(cell, column.resourceId, colors);
    ui.cells.set(cell, { day, column });

    for (const block of column.blocks) cell.appendChild(blockNode(block, column));

    cell.addEventListener("click", onCellClick);
    cell.addEventListener("pointermove", onCellPointerMove);
    cell.addEventListener("pointerleave", hideGhost);
    return cell;
  }

  function nowPosition(day, model) {
    const hours = (Date.now() - day.date.getTime()) / 3600000;
    if (hours < model.hourFrom || hours > model.hourTo) return null;
    return ((hours - model.hourFrom) / (model.hourTo - model.hourFrom)) * 100;
  }

  function resourceTracks(resources) {
    return resources
      .map((resource) => `${Math.max(1, Number(resource.visibleLanes ?? resource.capacity ?? resource.allocation) || 1)}fr`)
      .join(" ");
  }

  function applyMachineColor(node, resourceId, colors) {
    const color = colors?.get(String(resourceId));
    if (!color) return;
    node.classList.add("is-machine-colored");
    node.style.setProperty("--wg-machine-color", `var(--wg-family-${color.paletteIndex})`);
    node.style.setProperty("--wg-machine-shade", `${color.shade}%`);
  }

  function blockNode(block, column) {
    const node = el("div", "wg-block");
    if (isHorizontal()) {
      // The model's vertical percentages become the shared horizontal time axis.
      node.style.left = `calc(${block.top}% + 1px)`;
      node.style.right = `calc(${Math.max(0, 100 - block.top - block.height)}% + 1px)`;
      if (block.lanes > 1) {
        node.style.top = `calc(${(block.lane / block.lanes) * 100}% + 1px)`;
        node.style.bottom = `calc(${((block.lanes - block.lane - block.unitCount) / block.lanes) * 100}% + 1px)`;
      } else {
        node.style.top = "1px";
        node.style.bottom = "1px";
      }
    } else {
      node.style.top = `${block.top}%`;
      node.style.height = `${block.height}%`;
      if (block.lanes > 1) {
        node.style.left = `calc(${(block.lane / block.lanes) * 100}% + 1px)`;
        node.style.right = `calc(${((block.lanes - block.lane - block.unitCount) / block.lanes) * 100}% + 1px)`;
      }
    }
    node.dataset.blockId = block.id;

    const classes = [];
    if (block.mine) classes.push("is-mine");
    if (block.linked) classes.push("is-linked");
    if (block.reserved) classes.push("is-reserved");
    if (block.rawStart < block.start) classes.push("continues-before");
    if (block.rawEnd > block.end) classes.push("continues-after");
    node.classList.add(...classes);

    node.title = W.blockTooltip(block, column.name);

    const label = [CLOCK.format(new Date(block.rawStart)), block.name, block.count > 1 ? `×${block.count}` : ""]
      .filter(Boolean)
      .join(" ");
    node.appendChild(el("span", "wg-block-name", label));
    return node;
  }

  /* ------------------------------------------------------------------ *
   * Interaction
   * ------------------------------------------------------------------ */

  function stampAt(cell, event, entry) {
    const rect = cell.getBoundingClientRect();
    const size = isHorizontal() ? rect.width : rect.height;
    if (!size) return null;
    const offset = isHorizontal() ? event.clientX - rect.left : event.clientY - rect.top;
    const fraction = Math.min(1, Math.max(0, offset / size));
    const model = state.model;
    const hours = model.hourFrom + fraction * (model.hourTo - model.hourFrom);
    return entry.day.date.getTime() + hours * 3600000;
  }

  function snapMinutes() {
    return Number(cfg.overview?.booking?.slotSnapMinutes) || 15;
  }

  function slotFor(cell, event) {
    const entry = ui.cells.get(cell);
    if (!entry || !state.model) return null;
    const stamp = stampAt(cell, event, entry);
    if (stamp == null) return null;
    const rect = cell.getBoundingClientRect();
    const laneCount = Math.max(1, Number(entry.column.visibleLanes) || 1);
    // The preview follows the visible capacity lane under the pointer: across
    // the column in Caro, down the row in Yannik Kiosk.
    const laneSize = isHorizontal() ? rect.height : rect.width;
    const laneOffset = isHorizontal() ? event.clientY - rect.top : event.clientX - rect.left;
    const fraction = laneSize ? Math.min(1, Math.max(0, laneOffset / laneSize)) : 0;
    const laneIndex = Math.min(laneCount - 1, Math.floor(fraction * laneCount));
    return {
      entry,
      laneIndex,
      laneCount,
      slot: W.slotAt(entry.column, stamp, { snapMinutes: snapMinutes() }),
    };
  }

  /* ------------------------------------------------------------------ *
   * Keyboard slot cursor
   *
   * `b` (or opening the view with `bookingCursor`) arms an aimed slot;
   * arrows move it — up/down by the snap step, left/right between machines
   * with wrap into the neighbouring days — and Enter books it through the
   * same path as a click. Escape (via the overlay's `dismiss` hook) or a
   * pointer move puts it away again.
   * ------------------------------------------------------------------ */

  /** The aimed slot resolved against the visible days, or null. */
  function cursorHit() {
    const cursor = state.cursor;
    const model = state.model;
    if (!cursor || !model) return null;
    const day = visibleDayObjects(model)[cursor.dayIndex];
    const column = day?.columns?.[cursor.columnIndex];
    if (!day || !column) return null;
    const stamp = day.date.getTime() + cursor.minutes * 60000;
    return { day, column, stamp, slot: W.slotAt(column, stamp, { snapMinutes: snapMinutes() }) };
  }

  function cursorCell(day, column) {
    for (const [cell, entry] of ui.cells) {
      if (entry.day === day && entry.column === column) return cell;
    }
    return null;
  }

  /**
   * The earliest snap-aligned minute a cursor slot may start at on `day`:
   * the hour window's start, or the next snap boundary after now on days
   * that are already under way — the aimed slot never sits in the past.
   */
  function dayFloorMinutes(day, model, snap) {
    const earliest = Math.ceil((Date.now() - day.date.getTime()) / 60000 / snap) * snap;
    return Math.max(model.hourFrom * 60, earliest);
  }

  /** Clamp the cursor indices and start into what is visible and bookable. */
  function clampCursorToValid() {
    const cursor = state.cursor;
    const model = state.model;
    if (!cursor || !model) return;
    const days = visibleDayObjects(model);
    const snap = snapMinutes();
    const to = model.hourTo * 60 - snap;
    cursor.dayIndex = Math.min(Math.max(cursor.dayIndex, 0), Math.max(0, days.length - 1));
    const day = days[cursor.dayIndex];
    if (!day || !day.columns.length || dayFloorMinutes(day, model, snap) > to) {
      state.cursor = null;
      return;
    }
    cursor.columnIndex = Math.min(Math.max(cursor.columnIndex, 0), day.columns.length - 1);
    cursor.minutes = Math.min(
      Math.max(cursor.minutes, dayFloorMinutes(day, model, snap)),
      to,
    );
  }

  function armBookingCursor() {
    const model = state.model;
    const days = visibleDayObjects(model);
    if (!days.length) return false;
    const snap = snapMinutes();
    const to = model.hourTo * 60 - snap;
    // Arm on today at the next snap boundary; a day whose window is fully in
    // the past is skipped (a wholly past week means there is nothing to arm).
    let dayIndex = days.findIndex((day) => day.isToday);
    if (dayIndex < 0) dayIndex = 0;
    let minutes = -1;
    for (let i = dayIndex; i < days.length; i += 1) {
      const floor = dayFloorMinutes(days[i], model, snap);
      if (floor <= to) {
        dayIndex = i;
        minutes = floor;
        break;
      }
    }
    if (minutes < 0) {
      state.notice = "No bookable slots left in view.";
      renderNotice(currentSession());
      return false;
    }
    let columnIndex = 0;
    if (state.scope?.resourceId) {
      const index = model.resources.findIndex(
        (resource) => String(resource.id) === String(state.scope.resourceId),
      );
      if (index >= 0) columnIndex = index;
    }
    // The armed length starts at the dialog's default duration, snap-aligned;
    // `cursorSpan` still caps it at each slot's free gap.
    const span = Math.max(
      snap,
      Math.round((Number(cfg.overview?.booking?.defaultMinutes) || 60) / snap) * snap,
    );
    state.cursor = { dayIndex, columnIndex, minutes, span };
    updateCursorEl({ scroll: "center" });
    return true;
  }

  function disarmCursor() {
    state.cursor = null;
    ui.cursorEl?.remove();
    ui.cursorEl = null;
    ui.root?.querySelectorAll(".is-aimed").forEach((node) => node.classList.remove("is-aimed"));
    updateAim();
  }

  function moveCursor(dx, dy) {
    const cursor = state.cursor;
    const model = state.model;
    if (!cursor || !model) return;
    const days = visibleDayObjects(model);
    if (!days.length) return;
    const snap = snapMinutes();
    const to = model.hourTo * 60 - snap;
    if (dy) {
      const floor = dayFloorMinutes(days[cursor.dayIndex], model, snap);
      cursor.minutes = Math.min(Math.max(cursor.minutes + dy * snap, floor), to);
    }
    if (dx) {
      let dayIndex = cursor.dayIndex;
      let columnIndex = cursor.columnIndex + dx;
      while (columnIndex < 0 && dayIndex > 0) {
        dayIndex -= 1;
        columnIndex += days[dayIndex].columns.length;
      }
      while (dayIndex < days.length - 1 && columnIndex >= days[dayIndex].columns.length) {
        columnIndex -= days[dayIndex].columns.length;
        dayIndex += 1;
      }
      const landing = days[dayIndex];
      if (landing && dayFloorMinutes(landing, model, snap) <= to) {
        cursor.dayIndex = dayIndex;
        cursor.columnIndex = Math.min(Math.max(columnIndex, 0), landing.columns.length - 1);
        cursor.minutes = Math.min(
          Math.max(cursor.minutes, dayFloorMinutes(landing, model, snap)),
          to,
        );
      }
    }
    updateCursorEl({ scroll: "nearest" });
  }

  /** The aimed length: `cursor.span`, never longer than the free gap. */
  function cursorSpan(hit) {
    const snap = snapMinutes();
    const span = Math.max(snap, Math.round(state.cursor?.span || snap));
    const cap = Math.max(snap, hit?.slot?.gapMinutes || snap);
    return Math.min(span, cap);
  }

  /** `+` / `-` grow and shrink the aimed slot: a snap step, an hour with Shift. */
  function resizeCursor(dir, { hours = false } = {}) {
    const cursor = state.cursor;
    const model = state.model;
    if (!cursor || !model) return;
    const snap = snapMinutes();
    const hit = cursorHit();
    const windowEnd = model.hourTo * 60 - cursor.minutes;
    const cap = Math.max(snap, Math.min(hit?.slot?.gapMinutes || snap, windowEnd));
    cursor.span = Math.min(Math.max((cursor.span || snap) + dir * (hours ? 60 : snap), snap), cap);
    updateCursorEl();
  }

  /** Position a time interval along whichever axis time currently uses. */
  function positionTimeRange(node, start, lengthMs, base, windowMs) {
    const from = ((start - base) / windowMs) * 100;
    const size = (lengthMs / windowMs) * 100;
    if (isHorizontal()) {
      node.style.left = `${from}%`;
      node.style.width = `${size}%`;
    } else {
      node.style.top = `${from}%`;
      node.style.height = `${size}%`;
    }
  }

  function updateCursorEl({ scroll = false } = {}) {
    ui.cursorEl?.remove();
    ui.cursorEl = null;
    ui.root?.querySelectorAll(".is-aimed").forEach((node) => node.classList.remove("is-aimed"));
    clampCursorToValid();
    const hit = cursorHit();
    if (!hit) {
      state.cursor = null;
      updateAim();
      return;
    }
    const cell = cursorCell(hit.day, hit.column);
    if (!cell) {
      state.cursor = null;
      updateAim();
      return;
    }
    const model = state.model;
    const windowMs = (model.hourTo - model.hourFrom) * 3600000;
    const base = hit.day.date.getTime() + model.hourFrom * 3600000;
    const { slot } = hit;
    const span = cursorSpan(hit);
    const box = el(
      "div",
      `wg-cursor${slot.occupied ? " is-blocked" : ""}${slot.past ? " is-past" : ""}`,
    );
    positionTimeRange(box, slot.start, span * 60000, base, windowMs);
    box.title = `${hit.column.name} · ${CLOCK.format(new Date(slot.start))}–${CLOCK.format(new Date(slot.start + span * 60000))}`;
    cell.classList.add("is-aimed");
    cell.appendChild(box);
    if (isHorizontal()) {
      cell.closest(".wg-hrow")?.querySelector(".wg-hname")?.classList.add("is-aimed");
    } else {
      const head = ui.root?.querySelectorAll(".wg-dayhead")[state.cursor.dayIndex];
      head?.querySelectorAll(".wg-name")?.[state.cursor.columnIndex]?.classList.add("is-aimed");
    }
    ui.cursorEl = box;
    updateAim();
    if (scroll) {
      box.scrollIntoView(isHorizontal()
        ? { block: "nearest", inline: scroll }
        : { block: scroll, inline: "nearest" });
    }
  }

  /** The live aim readout above the grid while the cursor is armed. */
  function updateAim() {
    if (!ui.aim) return;
    const hit = cursorHit();
    if (!hit) {
      ui.aim.hidden = true;
      ui.aim.textContent = "";
      return;
    }
    const span = cursorSpan(hit);
    const start = new Date(hit.slot.start);
    const end = new Date(hit.slot.start + span * 60000);
    const directions = isHorizontal()
      ? "←→ time · ↑↓ machines"
      : "←→ machines · ↑↓ time";
    ui.aim.textContent =
      `Aiming ${hit.column.name} · ${WEEKDAY.format(hit.day.date)} ` +
      `${CLOCK.format(start)}–${CLOCK.format(end)} (${O.durationLabel(span)})` +
      ` — ${directions} · +/− length (⇧: hours) · Enter books · Esc drops`;
    ui.aim.hidden = false;
  }

  /** Enter on the aimed slot does what a click on it would. */
  function activateCursor() {
    const hit = cursorHit();
    if (!hit) return;
    const { day, column, slot } = hit;
    const occupied = slot.occupied;
    if (occupied) {
      if (!occupied.mine || occupied.reserved) return;
      if (occupied.rawStart <= Date.now()) {
        state.notice = "That booking already started and can't be cancelled here.";
        renderNotice(currentSession());
        return;
      }
      openCancel(occupied, { day, column });
      return;
    }
    if (slot.past) {
      state.notice = "That time has already passed.";
      renderNotice(currentSession());
      return;
    }
    state.notice = "";
    renderNotice(currentSession());
    dialogs.openBooking({
      resourceId: column.resourceId,
      resourceName: column.name,
      startStamp: slot.start,
      gapMs: slot.gapMinutes * 60000,
      durationMinutes: cursorSpan(hit),
    });
  }

  /** Escape drops the cursor before the overlay itself would close. */
  function dismiss() {
    if (!state.cursor) return false;
    disarmCursor();
    return true;
  }

  function onCellPointerMove(event) {
    if (state.cursor) disarmCursor();
    const cell = event.currentTarget;
    if (event.target.closest?.(".wg-block")) {
      hideGhost();
      return;
    }
    const hit = slotFor(cell, event);
    if (!hit || hit.slot.occupied || hit.slot.past) {
      hideGhost();
      return;
    }

    const model = state.model;
    const windowMs = (model.hourTo - model.hourFrom) * 3600000;
    const base = hit.entry.day.date.getTime() + model.hourFrom * 3600000;
    const length = Math.min(hit.slot.gapMinutes, snapMinutes()) * 60000;
    if (!ui.ghost) ui.ghost = el("div", "wg-ghost");
    if (ui.ghost.parentNode !== cell) cell.appendChild(ui.ghost);
    if (isHorizontal()) {
      ui.ghost.style.top = `calc(${(hit.laneIndex / hit.laneCount) * 100}% + 1px)`;
      ui.ghost.style.bottom = `calc(${((hit.laneCount - hit.laneIndex - 1) / hit.laneCount) * 100}% + 1px)`;
    } else {
      ui.ghost.style.left = `calc(${(hit.laneIndex / hit.laneCount) * 100}% + 1px)`;
      ui.ghost.style.right = `calc(${((hit.laneCount - hit.laneIndex - 1) / hit.laneCount) * 100}% + 1px)`;
    }
    positionTimeRange(ui.ghost, hit.slot.start, length, base, windowMs);
    ui.ghost.title = `Book from ${CLOCK.format(new Date(hit.slot.start))}${
      hit.slot.capacity > 1 ? ` · ${hit.slot.availableUnits} of ${hit.slot.capacity} units available` : ""
    }`;
  }

  function hideGhost() {
    ui.ghost?.remove();
  }

  function onCellClick(event) {
    const cell = event.currentTarget;
    const hit = slotFor(cell, event);
    if (!hit) return;
    const { entry, slot } = hit;
    const name = entry.column.name;
    const clickedBlock = event.target.closest?.(".wg-block");
    const targetBlock = clickedBlock
      ? entry.column.blocks.find((block) => block.id === clickedBlock.dataset.blockId)
      : null;
    if (clickedBlock && !targetBlock) return;

    const occupied = targetBlock || slot.occupied;
    if (occupied) {
      if (!occupied.mine || occupied.reserved) return;
      if (occupied.rawStart <= Date.now()) {
        state.notice = "That booking already started and can't be cancelled here.";
        renderNotice(currentSession());
        return;
      }
      openCancel(occupied, entry);
      return;
    }

    if (slot.past) {
      state.notice = "That time has already passed.";
      renderNotice(currentSession());
      return;
    }

    state.notice = "";
    renderNotice(currentSession());
    hideGhost();
    dialogs.openBooking({
      resourceId: entry.column.resourceId,
      resourceName: name,
      startStamp: slot.start,
      gapMs: slot.gapMinutes * 60000,
    });
  }

  function openCancel(block, entry) {
    const start = new Date(block.rawStart);
    const end = new Date(block.rawEnd);
    const pad = (value) => String(value).padStart(2, "0");
    dialogs.openCancel({
      resourceName: entry.column.name,
      booking: {
        id: block.id,
        resourceId: block.resourceId,
        resourceName: entry.column.name,
        day: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
        startTime: CLOCK.format(start),
        endTime: CLOCK.format(end),
        stamp: block.rawStart,
      },
    });
  }
})();
