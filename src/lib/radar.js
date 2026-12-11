/**
 * "Where is Paul?" — the radar's model. Paul wanders the workshop floor and a
 * few members chase him; he is always a moment ahead because he is busy fixing
 * a machine. Pure, deterministic per seed and dependency-free, so the view only
 * draws what `step()` leaves behind and the tests can run it without a browser.
 *
 * Positions are in a unit disc: the centre is (0, 0) and the scope's rim is
 * radius 1. Dots are kept inside `options.radius`, so they never touch the rim.
 */
(() => {
  "use strict";

  const TAU = Math.PI * 2;

  const DEFAULTS = {
    /** Members looking for Paul. */
    seekers: 3,
    /** Disc radii per second: Paul outruns a member even before he bolts. */
    paulSpeed: 0.34,
    /** His speed while a member is close; the story needs him to escape. */
    sprintSpeed: 0.68,
    seekerSpeed: 0.21,
    /** A seeker this close makes Paul head for the next machine. */
    alertRadius: 0.42,
    /** Paul is never closer than this to a seeker. */
    minGap: 0.16,
    /** Two members never overlap more than this. */
    seekerGap: 0.1,
    paulTurnRate: 3.2,
    seekerTurnRate: 1.9,
    /** Steering noise, radians per second. */
    paulWander: 1.1,
    seekerWander: 0.5,
    /** Seekers aim where Paul was about this many seconds ago. */
    seekerLag: 0.9,
    /** Dots stay inside this radius, leaving a margin to the scope's rim. */
    radius: 0.9,
    /** The radar sweep, radians per second. */
    sweepSpeed: 1.25,
    /**
     * Phosphor persistence, in seconds: a blip fades to 1/e this long after
     * the beam crossed it. The sweep takes about five seconds, so the dots
     * have dimmed right down before the beam comes round again.
     */
    persistence: 1.7,
  };

  function create(options = {}) {
    const seed = Number.isFinite(options.seed)
      ? options.seed >>> 0
      : Math.floor(Math.random() * 0xffffffff);
    const state = {
      options: { ...DEFAULTS, ...options, seed },
      seed,
      rng: mulberry32(seed),
      elapsed: 0,
      sweep: 0,
      paul: null,
      seekers: [],
    };
    scatter(state);
    return state;
  }

  /** Re-deals the room: Paul somewhere central, the seekers around him. */
  function scatter(state) {
    const o = state.options;
    const rng = state.rng;
    const angle = rng() * TAU;
    const distance = 0.15 + rng() * 0.3;
    state.paul = {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      angle: rng() * TAU,
      speed: o.paulSpeed,
    };

    state.seekers = [];
    const count = Math.max(1, Math.round(o.seekers));
    for (let index = 0; index < count; index += 1) {
      const spread = (index / count) * TAU + (rng() - 0.5) * 0.7;
      let seeker = null;
      for (let attempt = 0; attempt < 40; attempt += 1) {
        const radius = 0.45 + rng() * (o.radius - 0.45);
        const candidate = {
          index,
          x: Math.cos(spread) * radius,
          y: Math.sin(spread) * radius,
          angle: spread + Math.PI,
          speed: o.seekerSpeed * (0.9 + rng() * 0.2),
          aimX: state.paul.x,
          aimY: state.paul.y,
        };
        seeker = candidate;
        if (distanceTo(candidate, state.paul) >= o.minGap * 1.5) break;
      }
      state.seekers.push(seeker);
    }

    state.elapsed = 0;
    state.sweep = 0;
    return state;
  }

  /**
   * Advances everyone by `seconds`. Long gaps (a background tab, a debugger
   * pause) are clamped so nobody teleports across the scope in one frame.
   */
  function step(state, seconds) {
    const o = state.options;
    const dt = Math.min(Math.max(Number(seconds) || 0, 0), 0.1);
    if (dt <= 0) return state;

    const rng = state.rng;
    const paul = state.paul;
    state.elapsed += dt;
    state.sweep = wrap(state.sweep + o.sweepSpeed * dt);

    const nearest = nearestSeeker(state);
    const rim = Math.hypot(paul.x, paul.y) > o.radius * 0.86;

    let heading = paul.angle;
    let speed = o.paulSpeed;
    if (nearest && nearest.distance < o.alertRadius) {
      heading = Math.atan2(paul.y - nearest.seeker.y, paul.x - nearest.seeker.x);
      speed = o.sprintSpeed;
    } else if (rim) {
      // Turn back before the wall rather than grinding along it.
      heading = Math.atan2(-paul.y, -paul.x);
    }
    heading += (rng() - 0.5) * o.paulWander * dt * 2;
    paul.angle = turnToward(paul.angle, heading, o.paulTurnRate * dt);
    paul.speed += (speed - paul.speed) * Math.min(1, dt * 4);
    move(paul, paul.speed * dt, o.radius);

    for (const seeker of state.seekers) {
      // The aim lags behind Paul: the dots follow where he was, not where he is.
      const follow = Math.min(1, dt / o.seekerLag);
      seeker.aimX += (paul.x - seeker.aimX) * follow;
      seeker.aimY += (paul.y - seeker.aimY) * follow;
      let target = Math.atan2(seeker.aimY - seeker.y, seeker.aimX - seeker.x);
      target += (rng() - 0.5) * o.seekerWander * dt * 2;
      seeker.angle = turnToward(seeker.angle, target, o.seekerTurnRate * dt);
      move(seeker, seeker.speed * dt, o.radius);
    }

    separateSeekers(state);
    keepPaulAhead(state);
    return state;
  }

  function separateSeekers(state) {
    const o = state.options;
    for (let a = 0; a < state.seekers.length; a += 1) {
      for (let b = a + 1; b < state.seekers.length; b += 1) {
        const one = state.seekers[a];
        const two = state.seekers[b];
        const dx = two.x - one.x;
        const dy = two.y - one.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= o.seekerGap) continue;
        const angle = distance < 1e-6 ? (a + b) * 1.7 : Math.atan2(dy, dx);
        const push = (o.seekerGap - distance) / 2;
        one.x -= Math.cos(angle) * push;
        one.y -= Math.sin(angle) * push;
        two.x += Math.cos(angle) * push;
        two.y += Math.sin(angle) * push;
        clampToDisc(one, o.radius);
        clampToDisc(two, o.radius);
      }
    }
  }

  /**
   * The one rule the easter egg rests on: no seeker ever reaches Paul. After
   * moving, he is slid to the nearest point at `minGap` from every seeker that
   * got too close, staying inside the scope. Moving Paul is enough in a disc
   * this size, so the seekers are only pushed back in the pathological case.
   */
  function keepPaulAhead(state) {
    const o = state.options;
    for (let pass = 0; pass < 3; pass += 1) {
      let corrected = false;
      for (const seeker of state.seekers) {
        const dx = state.paul.x - seeker.x;
        const dy = state.paul.y - seeker.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= o.minGap) continue;
        corrected = true;
        const angle = distance < 1e-6 ? (seeker.index || 0) * (TAU / 3) : Math.atan2(dy, dx);
        if (!placeAtGap(state.paul, seeker, angle, o.minGap, o.radius)) {
          // No room in the disc for Paul: move the seeker to the far side.
          seeker.x = state.paul.x + Math.cos(angle) * o.minGap;
          seeker.y = state.paul.y + Math.sin(angle) * o.minGap;
          clampToDisc(seeker, o.radius);
        }
      }
      if (!corrected) return;
    }
  }

  /**
   * Puts `dot` exactly `gap` away from `anchor`, preferring the given direction
   * and fanning outwards when the rim is in the way.
   */
  function placeAtGap(dot, anchor, angle, gap, radius) {
    for (const offset of [0, 0.35, -0.35, 0.8, -0.8, 1.3, -1.3, 1.8, -1.8, Math.PI]) {
      const direction = angle + offset;
      const x = anchor.x + Math.cos(direction) * gap;
      const y = anchor.y + Math.sin(direction) * gap;
      if (Math.hypot(x, y) > radius) continue;
      dot.x = x;
      dot.y = y;
      return true;
    }
    return false;
  }

  function move(dot, distance, radius) {
    dot.x += Math.cos(dot.angle) * distance;
    dot.y += Math.sin(dot.angle) * distance;
    clampToDisc(dot, radius);
  }

  function clampToDisc(dot, radius) {
    const distance = Math.hypot(dot.x, dot.y);
    if (distance <= radius || distance === 0) return;
    dot.x = (dot.x / distance) * radius;
    dot.y = (dot.y / distance) * radius;
  }

  function turnToward(from, to, maxStep) {
    const difference = wrap(to - from);
    return wrap(from + Math.max(-maxStep, Math.min(maxStep, difference)));
  }

  function wrap(angle) {
    let value = angle % TAU;
    if (value > Math.PI) value -= TAU;
    if (value < -Math.PI) value += TAU;
    return value;
  }

  function distanceTo(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function nearestSeeker(state) {
    let nearest = null;
    for (const seeker of state.seekers) {
      const distance = distanceTo(seeker, state.paul);
      if (!nearest || distance < nearest.distance) nearest = { seeker, distance };
    }
    return nearest;
  }

  /**
   * A dot's bearing around the scope: clockwise from 12 o'clock, matching the
   * sweep (a conic gradient also starts at the top). Plain `atan2(y, x)` would
   * start at 3 o'clock and put every blip a quarter turn off the beam.
   */
  function angleOf(dot) {
    return Math.atan2(dot.x, -dot.y);
  }

  /**
   * How bright a dot is: 1 as the beam crosses it, then a phosphor decay until
   * the beam comes round again. Dots ahead of the beam carry the little that
   * is left from the previous sweep, so nothing ever disappears completely.
   */
  function blipCharge(dot, state) {
    const o = state.options;
    let behind = (state.sweep - angleOf(dot)) % TAU;
    if (behind < 0) behind += TAU;
    const since = behind / o.sweepSpeed;
    return Math.exp(-since / o.persistence);
  }

  function mulberry32(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value + 0x6d2b79f5) >>> 0;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  globalThis.OneJobRadar = {
    DEFAULTS,
    create,
    scatter,
    step,
    nearestSeeker,
    distanceTo,
    angleOf,
    blipCharge,
  };
})();
