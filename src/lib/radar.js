/**
 * "Where is Paul?" — the radar's model. Paul is the leading bird and the
 * members are a flock: every boid separates, aligns and gathers with its
 * neighbours while steering after him. The result is emergent, so nobody is
 * scripted and collisions are not prevented — the flock simply follows.
 *
 * Positions are in a unit disc: the centre is (0, 0) and the scope's rim is
 * radius 1. Dots are kept inside `options.radius`, so they never leave it.
 * Pure and deterministic per seed, so the view only draws the result and the
 * tests can step it without a browser.
 */
(() => {
  "use strict";

  const TAU = Math.PI * 2;

  const DEFAULTS = {
    /** Members in the flock. */
    seekers: 14,
    /** Units per second. Paul is a little faster, so he leads the flock. */
    paulMaxSpeed: 0.26,
    boidMaxSpeed: 0.23,
    /** Acceleration limit, units per second squared: the turning circle. */
    maxForce: 0.9,
    /** Neighbours inside this distance align and pull together. */
    perceptionRadius: 0.3,
    separationRadius: 0.11,
    separationWeight: 0.8,
    alignmentWeight: 1.2,
    cohesionWeight: 0.3,
    /** How strongly a boid steers after whoever is ahead of it. */
    seekWeight: 0.4,
    /** They aim this far behind, so the flock trails instead of piling on. */
    followDistance: 0.5,
    /**
     * A standing pull toward Paul on top of following a neighbour. Without it
     * the crowd drifts outward and strings along the edges of the area.
     */
    paulPull: 0.25,
    /**
     * Per-second chance that a boid loses heart and stops chasing for
     * `hangBackMin`–`hangBackMax` seconds, which keeps the crowd from
     * collapsing into one tight knot.
     */
    hangBackChance: 0.04,
    hangBackMin: 1.5,
    hangBackMax: 5,
    /** Close the gap fast when far, but never stop dead when near. */
    arriveRadius: 0.2,
    /** A drifting heading so the flock curls and streams instead of marching. */
    wanderForce: 0.15,
    wanderRate: 2.2,
    edgeWeight: 2.2,
    /** Dots stay inside this radius; they start turning back at edgeRadius. */
    radius: 0.94,
    edgeRadius: 0.84,
    /** Paul picks a new waypoint this often, in seconds. */
    waypointMin: 2.5,
    waypointMax: 5.5,
    /** The radar sweep, radians per second, and the blip persistence. */
    sweepSpeed: 0.9,
    persistence: 2,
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
      waypoint: { x: 0, y: 0 },
      waypointTtl: 0,
      /** The shape the crowd moves in; see `setArea`. */
      area: { shape: "disc", x: 1, y: 1 },
    };
    scatter(state);
    return state;
  }

  /** Re-deals the room: Paul somewhere central, the flock scattered around him. */
  function scatter(state) {
    const o = state.options;
    const rng = state.rng;
    const { x: reachX, y: reachY } = state.area;

    const angle = rng() * TAU;
    const distance = rng() * 0.5;
    state.paul = {
      x: Math.cos(angle) * distance * reachX,
      y: Math.sin(angle) * distance * reachY,
      vx: 0,
      vy: 0,
      wander: rng() * TAU,
    };

    state.seekers = [];
    const count = Math.max(1, Math.round(o.seekers));
    for (let index = 0; index < count; index += 1) {
      const spread = rng() * TAU;
      const radius = 0.15 + rng() * (o.edgeRadius - 0.15);
      const heading = rng() * TAU;
      const speed = o.boidMaxSpeed * (0.5 + rng() * 0.4);
      state.seekers.push({
        index,
        x: Math.cos(spread) * radius * reachX,
        y: Math.sin(spread) * radius * reachY,
        vx: Math.cos(heading) * speed,
        vy: Math.sin(heading) * speed,
        wander: rng() * TAU,
        // Individual differences: some birds are quicker, some see further,
        // some hang back. That is what lets groups merge and split again.
        maxSpeed: o.boidMaxSpeed * (0.85 + rng() * 0.27),
        perception: o.perceptionRadius * (0.75 + rng() * 0.6),
        followDistance: o.followDistance * (0.3 + rng() * 1.5),
        // Some birds care more about the flock than others, so groups form,
        // drift apart and merge again instead of moving as one rigid block.
        alignmentFactor: 0.7 + rng() * 0.6,
        cohesionFactor: 0.6 + rng() * 0.8,
        // Some people lose heart now and then: they drop out of the chase for
        // a few seconds, drift, and pick the trail up again afterwards.
        hangsBack: false,
        hangBackFor: 0,
        hangBackChance: o.hangBackChance * (0.4 + rng() * 1.2),
      });
    }

    pickWaypoint(state);
    state.elapsed = 0;
    state.sweep = 0;
    return state;
  }

  function pickWaypoint(state) {
    const o = state.options;
    const rng = state.rng;
    // Waypoints sit on the outer part of the area, so the flock works the
    // whole scene rather than milling around the middle.
    if (state.area.shape === "rect") {
      const reach = 0.9 - (1 - o.radius);
      state.waypoint = {
        x: (rng() * 2 - 1) * state.area.x * reach,
        y: (rng() * 2 - 1) * state.area.y * reach,
      };
    } else {
      const angle = rng() * TAU;
      const radius = 0.6 + rng() * 0.25;
      state.waypoint = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    }
    state.waypointTtl = o.waypointMin + rng() * (o.waypointMax - o.waypointMin);
    return state.waypoint;
  }

  /**
   * Advances the flock by `seconds`. Long gaps (a background tab, a debugger
   * pause) are clamped so nobody teleports across the scope in one frame.
   */
  function step(state, seconds) {
    const o = state.options;
    const dt = Math.min(Math.max(Number(seconds) || 0, 0), 0.1);
    if (dt <= 0) return state;

    state.elapsed += dt;
    state.sweep = wrap(state.sweep + o.sweepSpeed * dt);

    state.waypointTtl -= dt;
    if (state.waypointTtl <= 0 || distanceTo(state.paul, state.waypoint) < 0.06) {
      pickWaypoint(state);
    }

    for (const boid of state.seekers) updateHangBack(state, boid, dt);

    // Forces are computed from this frame's positions, then everyone moves
    // together — the usual boids order, and what makes the flock coherent.
    const paulForce = leaderForce(state, dt);
    const forces = state.seekers.map((boid) => boidForce(state, boid, dt));

    applyForce(state, state.paul, paulForce, o.paulMaxSpeed, dt);
    state.seekers.forEach((boid, index) => {
      applyForce(state, boid, forces[index], boid.maxSpeed, dt);
    });
    return state;
  }

  /** Whether a boid drops out of the chase this frame, and when it rejoins. */
  function updateHangBack(state, boid, dt) {
    const o = state.options;
    boid.hangBackFor -= dt;
    if (boid.hangBackFor > 0) return;
    boid.hangBackFor = 0;
    boid.hangsBack = state.rng() < boid.hangBackChance * dt;
    if (boid.hangsBack) {
      boid.hangBackFor = o.hangBackMin + state.rng() * (o.hangBackMax - o.hangBackMin);
    }
  }

  function leaderForce(state, dt) {
    const o = state.options;
    const paul = state.paul;
    let fx = 0;
    let fy = 0;

    // Tour the floor by waypoints, so he does not just orbit the middle.
    const [seekX, seekY] = seek(paul, state.waypoint.x, state.waypoint.y, o.paulMaxSpeed);
    fx += seekX;
    fy += seekY;

    // Wander: a slowly drifting heading of his own.
    paul.wander = wrap(paul.wander + (state.rng() - 0.5) * o.wanderRate * dt);
    fx += Math.cos(paul.wander) * o.wanderForce;
    fy += Math.sin(paul.wander) * o.wanderForce;

    const [edgeX, edgeY] = edgeForce(state, paul);
    fx += edgeX;
    fy += edgeY;
    return [fx, fy];
  }

  function boidForce(state, boid, dt) {
    const o = state.options;
    let separationX = 0;
    let separationY = 0;
    let alignmentX = 0;
    let alignmentY = 0;
    let cohesionX = 0;
    let cohesionY = 0;
    let separationCount = 0;
    let flockCount = 0;

    for (const other of state.seekers) {
      if (other === boid) continue;
      const dx = other.x - boid.x;
      const dy = other.y - boid.y;
      const distance = Math.hypot(dx, dy);
      if (distance < o.separationRadius && distance > 1e-6) {
        separationX -= dx / (distance * distance);
        separationY -= dy / (distance * distance);
        separationCount += 1;
      }
      if (distance < boid.perception) {
        alignmentX += other.vx;
        alignmentY += other.vy;
        cohesionX += other.x;
        cohesionY += other.y;
        flockCount += 1;
      }
    }

    let fx = 0;
    let fy = 0;

    if (separationCount) {
      const [steerX, steerY] = steer(boid, separationX, separationY, boid.maxSpeed);
      fx += steerX * o.separationWeight;
      fy += steerY * o.separationWeight;
    }
    if (flockCount) {
      const [alignX, alignY] = steer(
        boid,
        alignmentX / flockCount,
        alignmentY / flockCount,
        boid.maxSpeed,
      );
      fx += alignX * o.alignmentWeight * boid.alignmentFactor;
      fy += alignY * o.alignmentWeight * boid.alignmentFactor;

      const [cohesionSteerX, cohesionSteerY] = seek(
        boid,
        cohesionX / flockCount,
        cohesionY / flockCount,
        boid.maxSpeed,
      );
      fx += cohesionSteerX * o.cohesionWeight * boid.cohesionFactor;
      fy += cohesionSteerY * o.cohesionWeight * boid.cohesionFactor;
    }

    // Follow whoever is nearest ahead, falling back to Paul when nobody is in
    // sight. Each boid copies a different neighbour, so the flock strings out
    // into several groups instead of collapsing onto one.
    if (!boid.hangsBack) {
      const [seekX, seekY] = follow(state, boid, neighbourAhead(state, boid) || state.paul);
      fx += seekX * o.seekWeight;
      fy += seekY * o.seekWeight;
      // A weak standing pull toward Paul himself keeps the crowd spread over
      // the whole area rather than queuing along its edges.
      const [pullX, pullY] = seek(boid, state.paul.x, state.paul.y, boid.maxSpeed);
      fx += pullX * o.paulPull;
      fy += pullY * o.paulPull;
    }

    boid.wander = wrap(boid.wander + (state.rng() - 0.5) * o.wanderRate * dt);
    fx += Math.cos(boid.wander) * o.wanderForce;
    fy += Math.sin(boid.wander) * o.wanderForce;

    const [edgeX, edgeY] = edgeForce(state, boid);
    fx += edgeX;
    fy += edgeY;
    return [fx, fy];
  }

  /** Steering toward a point: the desired velocity minus the current one. */
  function seek(dot, x, y, maxSpeed) {
    const dx = x - dot.x;
    const dy = y - dot.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-9) return [0, 0];
    return [(dx / distance) * maxSpeed - dot.vx, (dy / distance) * maxSpeed - dot.vy];
  }

  /** The nearest boid in sight that is ahead of `boid`, or null. */
  function neighbourAhead(state, boid) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const other of state.seekers) {
      if (other === boid || other.hangsBack) continue;
      const dx = other.x - boid.x;
      const dy = other.y - boid.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= boid.perception || distance >= nearestDistance) continue;
      // Ahead means further along `boid`'s own heading.
      if (dx * boid.vx + dy * boid.vy <= 0) continue;
      // And nearer to Paul than the follower, so a chain always leads inward
      // instead of strings of people drifting along the edge of the area.
      if (distanceTo(other, state.paul) >= distanceTo(boid, state.paul)) continue;
      nearest = other;
      nearestDistance = distance;
    }
    return nearest;
  }

  /**
   * Follow the leader: aim at a point just behind it and try to move at its
   * velocity, easing off as the boid arrives. Velocity matching is what keeps
   * the flock moving with it instead of stopping and starting.
   */
  function follow(state, boid, leader = state.paul) {
    const o = state.options;
    const paul = leader;
    const paulSpeed = Math.hypot(paul.vx, paul.vy);
    let targetX = paul.x;
    let targetY = paul.y;
    if (paulSpeed > 1e-6) {
      targetX -= (paul.vx / paulSpeed) * boid.followDistance;
      targetY -= (paul.vy / paulSpeed) * boid.followDistance;
    }

    const dx = targetX - boid.x;
    const dy = targetY - boid.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-9) return [paul.vx - boid.vx, paul.vy - boid.vy];

    const closing = 0.45 + 0.55 * Math.min(1, distance / o.arriveRadius);
    const desiredX = paul.vx + (dx / distance) * boid.maxSpeed * closing;
    const desiredY = paul.vy + (dy / distance) * boid.maxSpeed * closing;
    return [desiredX - boid.vx, desiredY - boid.vy];
  }

  /** Steering toward a velocity, for alignment and separation. */
  function steer(dot, vx, vy, maxSpeed) {
    const speed = Math.hypot(vx, vy);
    if (speed < 1e-9) return [0, 0];
    return [(vx / speed) * maxSpeed - dot.vx, (vy / speed) * maxSpeed - dot.vy];
  }

  /** A push back toward the middle once a dot nears the edge of its area. */
  function edgeForce(state, dot) {
    const o = state.options;
    const area = state.area;
    const strength = o.maxForce * o.edgeWeight;

    if (area.shape === "rect") {
      const margin = 1 - o.radius;
      const soft = 1 - o.edgeRadius;
      const push = (position, half) => {
        const over = Math.abs(position) - (half - soft);
        if (over <= 0) return 0;
        return -Math.sign(position) * strength * Math.min(1, over / (soft - margin));
      };
      return [push(dot.x, area.x), push(dot.y, area.y)];
    }

    const distance = Math.hypot(dot.x, dot.y);
    if (distance <= o.edgeRadius || distance === 0) return [0, 0];
    const push = Math.min(1, (distance - o.edgeRadius) / (o.radius - o.edgeRadius));
    return [(-dot.x / distance) * strength * push, (-dot.y / distance) * strength * push];
  }

  function applyForce(state, dot, force, maxSpeed, dt) {
    const maxForce = state.options.maxForce;
    let [fx, fy] = force;
    const magnitude = Math.hypot(fx, fy);
    if (magnitude > maxForce) {
      fx = (fx / magnitude) * maxForce;
      fy = (fy / magnitude) * maxForce;
    }

    dot.vx += fx * dt;
    dot.vy += fy * dt;

    const speed = Math.hypot(dot.vx, dot.vy);
    if (speed > maxSpeed) {
      dot.vx = (dot.vx / speed) * maxSpeed;
      dot.vy = (dot.vy / speed) * maxSpeed;
    }

    dot.x += dot.vx * dt;
    dot.y += dot.vy * dt;
    clampToArea(state, dot);
  }

  function clampToArea(state, dot) {
    const o = state.options;
    const area = state.area;
    if (area.shape === "rect") {
      const limitX = area.x - (1 - o.radius);
      const limitY = area.y - (1 - o.radius);
      if (Math.abs(dot.x) > limitX) {
        dot.x = Math.sign(dot.x) * limitX;
        if (dot.vx * dot.x > 0) dot.vx = 0;
      }
      if (Math.abs(dot.y) > limitY) {
        dot.y = Math.sign(dot.y) * limitY;
        if (dot.vy * dot.y > 0) dot.vy = 0;
      }
      return;
    }

    const distance = Math.hypot(dot.x, dot.y);
    if (distance <= o.radius || distance === 0) return;
    const nx = dot.x / distance;
    const ny = dot.y / distance;
    dot.x = nx * o.radius;
    dot.y = ny * o.radius;
    // Slide along the rim instead of pushing through it.
    const outward = dot.vx * nx + dot.vy * ny;
    if (outward > 0) {
      dot.vx -= outward * nx;
      dot.vy -= outward * ny;
    }
  }

  /**
   * Changes the shape the crowd moves in: the unit disc, or a rectangle whose
   * half-extents are `x` and `y` in the same units (so a wide screen is
   * `{ shape: "rect", x: width / height, y: 1 }`). Dots are rescaled so they
   * keep their place on screen instead of snapping across the new boundary.
   */
  function setArea(state, area = {}) {
    const next =
      area.shape === "rect"
        ? { shape: "rect", x: Math.max(Number(area.x) || 1, 0.2), y: Math.max(Number(area.y) || 1, 0.2) }
        : { shape: "disc", x: 1, y: 1 };
    const scaleX = next.x / state.area.x;
    const scaleY = next.y / state.area.y;
    state.area = next;
    if (scaleX === 1 && scaleY === 1) return state;

    for (const dot of [state.paul, ...state.seekers]) {
      dot.x *= scaleX;
      dot.y *= scaleY;
      clampToArea(state, dot);
    }
    pickWaypoint(state);
    return state;
  }

  function distanceTo(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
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

  function wrap(angle) {
    let value = angle % TAU;
    if (value > Math.PI) value -= TAU;
    if (value < -Math.PI) value += TAU;
    return value;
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
    setArea,
    step,
    distanceTo,
    angleOf,
    blipCharge,
  };
})();
