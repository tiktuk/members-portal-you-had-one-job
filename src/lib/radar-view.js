/* global OneJobConfig, OneJobRadar */

/**
 * "Where is Paul?" — the Easter egg at the bottom of the One Job menu: a radar
 * scope where Paul wanders between machines while a few people try to find
 * him. The model (lib/radar.js) does the moving and guarantees he stays ahead;
 * this file only draws it. Mounted in the portal's shared overlay, so its
 * markup lives in a shadow root and its class names cannot meet Bootstrap.
 */
(() => {
  "use strict";

  const cfg = OneJobConfig;
  const R = OneJobRadar;

  const RADAR_CFG = () => cfg.radar || {};

  const ui = {
    root: null,
    doc: null,
    onClose: null,
    scope: null,
    sweep: null,
    paul: null,
    seekers: [],
    ping: null,
    pauseButton: null,
    motionNote: null,
    frame: 0,
    last: 0,
    running: false,
    /** The member asked for the motion to stop (or their system did). */
    paused: false,
    /** Half the scope's width in px; dot transforms are set from it. */
    half: 0,
    resizeObserver: null,
    onVisibilityChange: null,
    onMotionChange: null,
    media: null,
  };

  const state = {
    model: null,
    reducedMotion: false,
    /** The crowd the legend claims, rolled fresh on every open. */
    seekers: 0,
    /** Blips drawn for the crowd; thinned out above `DOT_CAP`. */
    blips: [],
  };

  const DEFAULT_SEEKERS = [1, 200];
  /**
   * Past this many people, one blip stands in for several, so a big crowd
   * reads as a flock instead of a smear. Each blip carries its share of the
   * crowd as `weight`, which draws it brighter and larger.
   */
  const DOT_CAP = 80;

  function rollPeople() {
    const range = RADAR_CFG().seekers;
    const [min, max] = Array.isArray(range) && range.length === 2 ? range.map(Number) : DEFAULT_SEEKERS;
    if (!Number.isFinite(min) || !Number.isFinite(max)) return DEFAULT_SEEKERS[0];
    const low = Math.min(min, max);
    const high = Math.max(min, max);
    return Math.floor(low + Math.random() * (high - low + 1));
  }

  /** How many blips the scope draws for `people`, and what each stands for. */
  function planBlips(people) {
    const count = Math.max(1, Math.min(people, DOT_CAP));
    const base = Math.floor(people / count);
    const extra = people % count;
    return Array.from({ length: count }, (_, index) => ({
      weight: base + (index < extra ? 1 : 0),
      ordinal: index + 1,
    }));
  }

  globalThis.OneJobRadarView = { mount, destroy };

  function mount(root, options = {}) {
    destroy();

    ui.root = root;
    ui.doc = root.ownerDocument;
    ui.onClose = typeof options.onClose === "function" ? options.onClose : null;

    state.reducedMotion = prefersReducedMotion();
    state.seekers = rollPeople();
    state.blips = planBlips(state.seekers);
    state.model = R.create({ seekers: state.blips.length });

    root.classList.add("overview", "radar", "is-panel");
    root.replaceChildren(buildShell());
    measureScope();
    observeScope();

    ui.onVisibilityChange = onVisibilityChange;
    ui.doc.addEventListener("visibilitychange", ui.onVisibilityChange);
    listenForMotionChange();
    // Reduced motion starts on a still frame; the Play button opts in.
    ui.paused = state.reducedMotion;
    syncPauseButton();
    if (!ui.paused) start();
    else render();

    return {
      destroy,
      ping: ping,
      pause: () => setPaused(true),
      resume: () => setPaused(false),
      isRunning: () => ui.running,
    };
  }

  function destroy() {
    stop();
    ui.resizeObserver?.disconnect();
    if (ui.onVisibilityChange) ui.doc?.removeEventListener("visibilitychange", ui.onVisibilityChange);
    if (ui.onMotionChange) ui.media?.removeEventListener?.("change", ui.onMotionChange);
    if (ui.root) ui.root.replaceChildren();

    ui.root = null;
    ui.doc = null;
    ui.onClose = null;
    ui.scope = null;
    ui.sweep = null;
    ui.paul = null;
    ui.seekers = [];
    ui.ping = null;
    ui.pauseButton = null;
    ui.motionNote = null;
    ui.frame = 0;
    ui.last = 0;
    ui.running = false;
    ui.paused = false;
    ui.half = 0;
    ui.resizeObserver = null;
    ui.onVisibilityChange = null;
    ui.onMotionChange = null;
    ui.media = null;
    state.model = null;
    state.seekers = 0;
    state.blips = [];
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

  const GRID_ICON =
    '<svg viewBox="0 0 24 24" height="14" width="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><circle cx="12" cy="12" r="5"></circle><circle cx="12" cy="12" r="1.4" fill="currentColor"></circle><path d="M12 3v3M12 18v3M3 12h3M18 12h3"></path></svg>';

  const CLOSE_ICON = "×";

  function buildShell() {
    const fragment = ui.doc.createDocumentFragment();

    const main = el("main", "radar-main");
    const stage = el("div", "radar-stage");
    ui.scope = el("div", "radar-scope");
    ui.scope.setAttribute("role", "img");
    ui.scope.setAttribute("aria-label", "Radar scope: Paul and the people looking for him");

    const grid = el("div", "radar-grid");
    grid.innerHTML = gridMarkup();
    ui.sweep = el("div", "radar-sweep");
    ui.scope.append(grid, ui.sweep);

    ui.paul = dotNode("paul", "Paul");
    ui.scope.appendChild(ui.paul);
    ui.seekers = state.blips.map((blip) => {
      const node = dotNode("seeker", dotLabel(blip));
      node.style.setProperty("--weight", String(blip.weight));
      return node;
    });
    for (const seeker of ui.seekers) ui.scope.appendChild(seeker);

    stage.appendChild(ui.scope);
    main.appendChild(stage);

    // The console's chrome floats over the scope, so the radar itself can use
    // the whole panel.
    const hud = el("div", "radar-hud");
    const top = el("div", "radar-hud-top");

    // The legend sits right under the title so it explains the dots without
    // floating over the bottom of the scope.
    const heading = el("div", "radar-heading");
    heading.appendChild(el("h1", null, RADAR_CFG().label || "Where is Paul?"));
    const legend = el("div", "radar-legend");
    legend.append(
      legendItem("Paul", "is-paul"),
      legendItem(`${state.seekers} people looking for him`),
    );
    heading.appendChild(legend);
    top.appendChild(heading);

    const actions = el("div", "radar-actions");
    ui.ping = el("button", "button radar-ping");
    ui.ping.type = "button";
    ui.ping.innerHTML = GRID_ICON;
    ui.ping.append(el("span", null, "Ping"));
    ui.ping.title = "Scan the room again";
    ui.ping.addEventListener("click", ping);
    actions.appendChild(ui.ping);

    ui.pauseButton = el("button", "button radar-pause");
    ui.pauseButton.type = "button";
    ui.pauseButton.addEventListener("click", () => setPaused(!ui.paused));
    actions.appendChild(ui.pauseButton);

    const close = el("button", "button button-icon", CLOSE_ICON);
    close.type = "button";
    close.title = "Close the radar";
    close.setAttribute("aria-label", "Close the radar");
    close.addEventListener("click", () => ui.onClose?.());
    actions.appendChild(close);
    top.appendChild(actions);

    // Only the reduced-motion notice lives at the bottom now; the legend
    // moved up under the title.
    const bottom = el("div", "radar-hud-bottom");
    ui.motionNote = el(
      "p",
      "radar-note radar-note-motion",
      "Motion is off because your system asks for reduced motion. Ping draws a new scan.",
    );
    ui.motionNote.hidden = !state.reducedMotion;
    bottom.appendChild(ui.motionNote);

    hud.append(top, bottom);
    fragment.append(main, hud);
    return fragment;
  }

  function gridMarkup() {
    const ring = (radius, className = "radar-ring") =>
      `<circle class="${className}" cx="50" cy="50" r="${radius}"></circle>`;
    const ticks = [];
    for (let index = 0; index < 24; index += 1) {
      const angle = (index / 24) * Math.PI * 2;
      const inner = index % 6 === 0 ? 43 : 46;
      ticks.push(
        `<line class="radar-tick" x1="${50 + Math.cos(angle) * inner}" y1="${50 + Math.sin(angle) * inner}" x2="${50 + Math.cos(angle) * 49}" y2="${50 + Math.sin(angle) * 49}"></line>`,
      );
    }
    return [
      '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">',
      ring(16.7),
      ring(33.3),
      ring(50, "radar-ring radar-rim"),
      '<path class="radar-axis" d="M50 0v100M0 50h100"></path>',
      ticks.join(""),
      "</svg>",
    ].join("");
  }

  function dotNode(kind, label) {
    const node = el("div", `radar-dot is-${kind}`);
    node.title = label;
    return node;
  }

  /** A blip that stands for several people says how many. */
  function dotLabel(blip) {
    return blip.weight > 1
      ? `${blip.weight} people, looking for Paul`
      : `Person ${blip.ordinal}, looking for Paul`;
  }

  function legendItem(label, className = "") {
    const item = el("span", "radar-legend-item");
    item.append(el("span", `radar-swatch ${className}`.trim()), el("span", null, label));
    return item;
  }

  /* ------------------------------------------------------------------ *
   * Motion
   * ------------------------------------------------------------------ */

  function start() {
    if (ui.running || !ui.root || ui.doc.hidden || ui.paused) return;
    ui.running = true;
    ui.last = 0;
    ui.frame = ui.doc.defaultView.requestAnimationFrame(tick);
  }

  function stop() {
    if (ui.frame && ui.doc) ui.doc.defaultView.cancelAnimationFrame(ui.frame);
    ui.frame = 0;
    ui.running = false;
    ui.last = 0;
  }

  /** The Pause/Play control; reduced motion starts paused and can be opted in. */
  function setPaused(paused) {
    ui.paused = paused;
    syncPauseButton();
    if (paused) {
      stop();
      render();
    } else {
      start();
    }
  }

  function syncPauseButton() {
    if (!ui.pauseButton) return;
    const label = ui.paused ? "Play" : "Pause";
    ui.pauseButton.textContent = label;
    ui.pauseButton.title = ui.paused ? "Let the dots move again" : "Stop the radar sweeping";
    if (ui.motionNote) ui.motionNote.hidden = !(state.reducedMotion && ui.paused);
  }

  function tick(now) {
    if (!ui.root) return;
    ui.frame = ui.doc.defaultView.requestAnimationFrame(tick);
    // The first frame after a pause only sets the clock; a backgrounded tab
    // must not age the model by the whole gap.
    const delta = ui.last ? Math.min((now - ui.last) / 1000, 0.1) : 0;
    ui.last = now;
    if (delta) R.step(state.model, delta);
    render();
  }

  function render() {
    if (!ui.root) return;
    const { model } = state;
    // A paused frame has no fresh sweep, so keep every blip readable.
    const floor = ui.paused ? 0.5 : 0;
    drawDot(ui.paul, model.paul, model, floor);
    model.seekers.forEach((seeker, index) => {
      const node = ui.seekers[index];
      if (node) drawDot(node, seeker, model, floor);
    });

    ui.sweep.style.transform = `rotate(${(model.sweep * 180) / Math.PI}deg)`;
  }

  /**
   * Every dot is the same: the beam charges it, then the phosphor decays until
   * the next pass. Only its colour says who is who.
   */
  function drawDot(node, dot, model, floor) {
    position(node, dot);
    const charge = Math.max(R.blipCharge(dot, model), floor);
    node.style.setProperty("--charge", charge.toFixed(3));
  }

  /**
   * Dots sit at the scope's centre and are moved with `transform`, which stays
   * on the compositor; `left`/`top` would relayout the scope every frame.
   */
  function position(node, dot) {
    node.style.setProperty("--dx", `${(dot.x * ui.half).toFixed(2)}px`);
    node.style.setProperty("--dy", `${(dot.y * ui.half).toFixed(2)}px`);
  }

  function measureScope() {
    ui.half = (ui.scope?.clientWidth || 0) / 2;
  }

  function observeScope() {
    if (typeof ResizeObserver !== "function" || !ui.scope) return;
    ui.resizeObserver = new ResizeObserver(() => {
      measureScope();
      render();
    });
    ui.resizeObserver.observe(ui.scope);
  }

  function ping() {
    if (!state.model) return;
    R.scatter(state.model);
    render();
  }

  function onVisibilityChange() {
    if (ui.doc.hidden) stop();
    else start();
  }

  function prefersReducedMotion() {
    try {
      return Boolean(ui.doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    } catch {
      return false;
    }
  }

  function listenForMotionChange() {
    const media = ui.doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    ui.media = media;
    ui.onMotionChange = () => {
      state.reducedMotion = Boolean(media.matches);
      setPaused(state.reducedMotion);
    };
    media.addEventListener?.("change", ui.onMotionChange);
  }
})();
