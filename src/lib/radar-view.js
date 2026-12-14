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

  /**
   * The two independent switches. Scope draws the radar and the circle its
   * scene sits in; Area is the shape the boids move in, circle or the whole
   * overlay, and applies whether or not the radar is drawn.
   */
  const TOGGLES = [
    {
      id: "scope",
      label: "Scope",
      title: "Show or hide the radar rings and beam",
      on: "Hide the radar and just watch the crowd move",
      off: "Show the radar",
    },
    {
      id: "area",
      label: "Circle",
      title: "Confine the boids to the circle",
      on: "Let the boids use the whole overlay",
      off: "Confine the boids to the circle",
    },
  ];

  const ui = {
    root: null,
    doc: null,
    onClose: null,
    scope: null,
    sweep: null,
    paul: null,
    seekers: [],
    motionNote: null,
    frame: 0,
    last: 0,
    running: false,
    /** The member asked for the motion to stop (or their system did). */
    paused: false,
    /** Pixels per model unit (half the scene's height); same on both axes. */
    half: 0,
    toggleButtons: {},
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
    /** Draw the radar, grid and beam. */
    scope: true,
    /** "circle" confines the boids to the round area; "full" is the overlay. */
    area: "circle",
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

  globalThis.OneJobRadarView = { mount, destroy, TOGGLES };

  function mount(root, options = {}) {
    destroy();

    ui.root = root;
    ui.doc = root.ownerDocument;
    ui.onClose = typeof options.onClose === "function" ? options.onClose : null;

    state.reducedMotion = prefersReducedMotion();
    state.seekers = rollPeople();
    state.blips = planBlips(state.seekers);
    state.model = R.create({ seekers: state.blips.length });
    state.scope = options.scope !== false;
    state.area = options.area === "full" ? "full" : "circle";

    root.classList.add("overview", "radar", "is-panel");
    root.replaceChildren(buildShell());
    measureScope();
    observeScope();

    ui.onVisibilityChange = onVisibilityChange;
    ui.doc.addEventListener("visibilitychange", ui.onVisibilityChange);
    listenForMotionChange();
    // Reduced motion starts on a still frame; a fresh scan is drawn on open
    // and when the system asks for reduced motion.
    ui.paused = state.reducedMotion;
    syncMotionNote();
    if (!ui.paused) start();
    else render();

    return {
      destroy,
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
    ui.motionNote = null;
    ui.toggleButtons = {};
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
    state.scope = true;
    state.area = "circle";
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
    const toggles = el("div", "radar-toggles");
    toggles.setAttribute("role", "group");
    toggles.setAttribute("aria-label", "Radar and area");
    for (const toggle of TOGGLES) {
      const button = el("button", "button radar-toggle");
      button.type = "button";
      button.dataset.toggle = toggle.id;
      button.addEventListener("click", () =>
        setToggle(toggle.id, toggle.id === "scope" ? !state.scope : state.area !== "full"),
      );
      toggles.appendChild(button);
      ui.toggleButtons[toggle.id] = button;
    }
    // The buttons must exist before their labels and pressed states are set.
    applyToggles(ui.scope);
    actions.appendChild(toggles);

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
      "Motion is off because your system asks for reduced motion. The scan still follows Paul.",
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

  /** The scene classes and the two toggle buttons. */
  function applyToggles(scope) {
    const full = state.area === "full";
    scope.classList.toggle("is-full", full);
    scope.classList.toggle("is-scopeless", !state.scope);

    const scopeButton = ui.toggleButtons.scope;
    if (scopeButton) {
      setLabel(scopeButton, "Scope");
      scopeButton.title = state.scope ? TOGGLES[0].on : TOGGLES[0].off;
      scopeButton.setAttribute("aria-pressed", String(state.scope));
    }
    const areaButton = ui.toggleButtons.area;
    if (areaButton) {
      setLabel(areaButton, full ? "Full" : "Circle");
      areaButton.title = full ? TOGGLES[1].on : TOGGLES[1].off;
      areaButton.setAttribute("aria-pressed", String(full));
    }
  }

  function setLabel(button, label) {
    button.textContent = label;
    button.setAttribute("aria-label", label);
  }

  function setToggle(id, on) {
    if (id === "scope") state.scope = Boolean(on);
    else state.area = on ? "full" : "circle";
    if (ui.scope) applyToggles(ui.scope);
    // The scene is a different size and shape in each area.
    measureScope();
    render();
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

  /** Reduced motion starts on a still frame; nothing on screen to opt in. */
  function setPaused(paused) {
    ui.paused = paused;
    syncMotionNote();
    if (paused) {
      stop();
      render();
    } else {
      start();
    }
  }

  function syncMotionNote() {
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

  /**
   * One scale for both axes: half the scene's height is one model unit, so
   * nothing is ever stretched. The circle is a square scene and the model's
   * unit disc; in Full the scene is the whole overlay and the model's area is
   * the matching rectangle, so the crowd reaches every edge. The rings are
   * circles sized to circumscribe that rectangle, so the outer ring touches the
   * corners and the beam lights the whole screen.
   */
  function measureScope() {
    const width = ui.scope?.clientWidth || 0;
    const height = ui.scope?.clientHeight || 0;
    if (!width || !height) return;

    const full = state.area === "full";
    ui.half = height / 2;
    if (state.model) {
      R.setArea(state.model, full ? { shape: "rect", x: width / height, y: 1 } : { shape: "disc" });
    }

    const diagonal = full ? Math.hypot(width, height) : width;
    ui.scope.style.setProperty("--radar-diag", `${diagonal.toFixed(1)}px`);
    // Keep the rings' line weight the same however large they are drawn.
    ui.scope.style.setProperty("--radar-k", (height / diagonal).toFixed(4));
  }

  function observeScope() {
    if (typeof ResizeObserver !== "function" || !ui.scope) return;
    ui.resizeObserver = new ResizeObserver(() => {
      measureScope();
      render();
    });
    ui.resizeObserver.observe(ui.scope);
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
