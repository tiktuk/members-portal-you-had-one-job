import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const source = readFileSync(join(root, "src", "lib", "radar.js"), "utf8");
const context = vm.createContext({ console, Math });
vm.runInContext(source, context, { filename: "lib/radar.js" });
const radar = context.OneJobRadar;

/** Runs the model for `seconds` at `fps`, returning the closest anyone got. */
function run(state, seconds, fps = 60) {
  const dt = 1 / fps;
  let closest = Infinity;
  for (let frame = 0; frame < Math.round(seconds * fps); frame += 1) {
    radar.step(state, dt);
    for (const seeker of state.seekers) {
      closest = Math.min(closest, radar.distanceTo(seeker, state.paul));
    }
  }
  return closest;
}

test("the model is deterministic per seed", () => {
  const one = radar.create({ seed: 42 });
  const two = radar.create({ seed: 42 });
  run(one, 8);
  run(two, 8);
  assert.equal(one.paul.x, two.paul.x);
  assert.equal(one.paul.y, two.paul.y);
  assert.deepEqual(
    one.seekers.map((seeker) => [seeker.x, seeker.y]),
    two.seekers.map((seeker) => [seeker.x, seeker.y]),
  );

  const other = radar.create({ seed: 7 });
  run(other, 8);
  assert.notEqual(one.paul.x, other.paul.x);
});

test("Paul is never caught, however long the radar runs", () => {
  for (const seed of [1, 2, 3, 99, 1234, 987654]) {
    const state = radar.create({ seed, seekers: 5 });
    const closest = run(state, 180);
    assert.ok(
      closest >= state.options.minGap - 1e-9,
      `seed ${seed}: a seeker got within ${closest} of Paul`,
    );
  }
});

test("everyone stays inside the scope", () => {
  const state = radar.create({ seed: 5, seekers: 6 });
  const radius = state.options.radius;
  for (let frame = 0; frame < 60 * 120; frame += 1) {
    radar.step(state, 1 / 60);
    for (const dot of [state.paul, ...state.seekers]) {
      const distance = Math.hypot(dot.x, dot.y);
      assert.ok(distance <= radius + 1e-9, `dot escaped to ${distance}`);
    }
  }
});

test("Paul keeps a lead rather than letting the pack close in", () => {
  const state = radar.create({ seed: 11, seekers: 4 });
  run(state, 5);
  let total = 0;
  for (let frame = 0; frame < 60 * 60; frame += 1) {
    radar.step(state, 1 / 60);
    total += radar.nearestSeeker(state).distance;
  }
  const average = total / (60 * 60);
  assert.ok(average > 0.3, `seekers averaged ${average} from Paul`);
});

test("seekers trail Paul instead of tracking him exactly", () => {
  const state = radar.create({ seed: 21, seekers: 1 });
  // Park Paul and the seeker, then move Paul in one jump; the seeker's aim
  // must still be catching up a moment later.
  state.paul.x = -0.5;
  state.paul.y = 0;
  const seeker = state.seekers[0];
  seeker.x = 0.5;
  seeker.y = 0;
  seeker.aimX = 0.5;
  seeker.aimY = 0;
  radar.step(state, 0.05);
  const firstAim = radar.distanceTo({ x: seeker.aimX, y: seeker.aimY }, state.paul);
  for (let frame = 0; frame < 30; frame += 1) radar.step(state, 1 / 60);
  const laterAim = radar.distanceTo({ x: seeker.aimX, y: seeker.aimY }, state.paul);
  assert.ok(firstAim > 0.5, `the aim started ${firstAim} from Paul`);
  assert.ok(laterAim < firstAim, "the aim should keep closing in on Paul");
});

test("a blip is brightest under the beam and fades until the next pass", () => {
  const state = radar.create({ seed: 3 });
  const dot = { x: 1, y: 0 };
  const bearing = radar.angleOf(dot);
  assert.equal(bearing, Math.PI / 2, "bearings run clockwise from 12 o'clock");
  assert.equal(radar.angleOf({ x: 0, y: -1 }), 0);
  assert.equal(radar.angleOf({ x: 0, y: 1 }), Math.PI);

  state.sweep = bearing;
  assert.equal(radar.blipCharge(dot, state), 1);

  const charges = [0.2, 0.8, 2, 4].map((ahead) => {
    state.sweep = bearing + ahead;
    return radar.blipCharge(dot, state);
  });
  assert.ok(charges.every((charge) => charge > 0 && charge < 1));
  assert.deepEqual([...charges].sort((a, b) => b - a), charges, "the charge must decay");

  // Just ahead of the beam, a dot still carries what is left of last sweep.
  state.sweep = bearing - 0.4;
  const carried = radar.blipCharge(dot, state);
  assert.ok(carried > 0 && carried < charges[charges.length - 1]);
});

test("the sweep turns, and scatter deals a new room", () => {
  const state = radar.create({ seed: 3 });
  const before = state.sweep;
  radar.step(state, 0.05);
  assert.notEqual(state.sweep, before);

  const was = [state.paul.x, state.paul.y];
  radar.scatter(state);
  assert.equal(state.elapsed, 0);
  assert.notDeepEqual([state.paul.x, state.paul.y], was);
  assert.equal(state.seekers.length, state.options.seekers);
  for (const seeker of state.seekers) {
    assert.ok(radar.distanceTo(seeker, state.paul) >= state.options.minGap);
  }
});

test("the radar can be paused and honours reduced motion", () => {
  const view = readFileSync(join(root, "src", "lib", "radar-view.js"), "utf8");
  assert.match(view, /radar-pause/);
  assert.match(view, /prefers-reduced-motion: reduce/);
  assert.match(view, /function setPaused/);
  assert.match(view, /requestAnimationFrame/);
});

test("the One Job menu ends with Where is Paul?", () => {
  const content = readFileSync(join(root, "src", "content.js"), "utf8");
  const menu = content.slice(content.indexOf("function renderMenuContent"));
  const paul = menu.indexOf("cfg.radar?.label");
  const tour = menu.indexOf('cfg.nav.tourLabel || "Feature tour"');
  assert.ok(paul > tour, "Where is Paul? belongs after the Feature tour row");
  assert.match(content, /function openRadarOverlay/);
  assert.match(content, /kind: "radar"/);
});

test("the radar ships its model, view and stylesheet", () => {
  const manifest = JSON.parse(readFileSync(join(root, "src", "manifest.json"), "utf8"));
  const scripts = manifest.content_scripts.flatMap((entry) => entry.js);
  assert.ok(scripts.indexOf("lib/radar.js") > scripts.indexOf("lib/weekgrid.js"));
  assert.ok(scripts.indexOf("lib/radar-view.js") > scripts.indexOf("lib/radar.js"));
  assert.ok(scripts.indexOf("lib/radar-view.js") < scripts.indexOf("content.js"));
  const resources = manifest.web_accessible_resources.flatMap((entry) => entry.resources);
  assert.ok(resources.includes("radar.css"));
});
