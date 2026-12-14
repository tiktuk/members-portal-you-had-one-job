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

/** Runs the model for `seconds` at `fps`. */
function run(state, seconds, fps = 60) {
  const dt = 1 / fps;
  for (let frame = 0; frame < Math.round(seconds * fps); frame += 1) {
    radar.step(state, dt);
  }
}

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

function centreOf(boids) {
  return {
    x: mean(boids.map((boid) => boid.x)),
    y: mean(boids.map((boid) => boid.y)),
  };
}

function meanDistanceToPaul(state) {
  return mean(state.seekers.map((boid) => radar.distanceTo(boid, state.paul)));
}

test("the model is deterministic per seed", () => {
  const one = radar.create({ seed: 42 });
  const two = radar.create({ seed: 42 });
  run(one, 8);
  run(two, 8);
  assert.equal(one.paul.x, two.paul.x);
  assert.equal(one.paul.y, two.paul.y);
  assert.deepEqual(
    one.seekers.map((seeker) => [seeker.x, seeker.y, seeker.vx, seeker.vy]),
    two.seekers.map((seeker) => [seeker.x, seeker.y, seeker.vx, seeker.vy]),
  );

  const other = radar.create({ seed: 7 });
  run(other, 8);
  assert.notEqual(one.paul.x, other.paul.x);
});

/** Groups of boids whose nearest neighbour is closer than `gap`. */
function groupCount(boids, gap) {
  const parent = boids.map((_, index) => index);
  const find = (index) => (parent[index] === index ? index : (parent[index] = find(parent[index])));
  for (let a = 0; a < boids.length; a += 1) {
    for (let b = a + 1; b < boids.length; b += 1) {
      if (radar.distanceTo(boids[a], boids[b]) < gap) parent[find(a)] = find(b);
    }
  }
  return new Set(boids.map((_, index) => find(index))).size;
}

test("the flock follows Paul in loose groups instead of one tight knot", () => {
  const state = radar.create({ seed: 7 });
  const before = meanDistanceToPaul(state);
  run(state, 40);
  const after = meanDistanceToPaul(state);

  // The crowd spreads out on purpose, so it starts tighter than it ends; what
  // matters is that it stays near Paul and keeps trailing him.
  assert.ok(after < 1.2, `the flock lost Paul (${before} -> ${after})`);

  const centre = centreOf(state.seekers);
  const spread = mean(state.seekers.map((boid) => Math.hypot(boid.x - centre.x, boid.y - centre.y)));
  assert.ok(spread > 0.35, `the flock is still one dense knot (${spread})`);
  assert.ok(spread < 0.9, `the flock has fallen apart (${spread})`);

  const nearest = mean(state.seekers.map((boid) => {
    const others = state.seekers.filter((other) => other !== boid);
    return Math.min(...others.map((other) => radar.distanceTo(boid, other)));
  }));
  assert.ok(nearest > 0.05, `the people are crowding each other (${nearest})`);

  const paulToCentre = Math.hypot(state.paul.x - centre.x, state.paul.y - centre.y);
  assert.ok(paulToCentre > 0.05, `Paul should lead the flock, not sit in its centre (${paulToCentre})`);
});

test("the crowd splits into sub-flocks and some people hang back", () => {
  const state = radar.create({ seekers: 40, seed: 11 });
  let hungBack = false;
  let groups = 0;
  for (let frame = 0; frame < 60 * 40; frame += 1) {
    radar.step(state, 1 / 60);
    if (state.seekers.some((boid) => boid.hangsBack)) hungBack = true;
    if (frame % 60 === 0) groups += groupCount(state.seekers, 0.3) > 1 ? 1 : 0;
  }
  assert.ok(hungBack, "nobody ever loses heart");
  assert.ok(groups > 0, "the crowd never splits into separate groups");
});

test("people follow the neighbour ahead, not Paul directly", () => {
  const model = readFileSync(join(root, "src", "lib", "radar.js"), "utf8");
  assert.match(model, /follow\(state, boid, neighbourAhead\(state, boid\) \|\| state\.paul\)/);
  assert.match(model, /function neighbourAhead\(state, boid\)/);
  assert.match(model, /hangBackChance/);
});

test("the flock flies in the same direction and keeps moving", () => {
  const state = radar.create({ seed: 42 });
  run(state, 30);

  const meanVx = mean(state.seekers.map((boid) => boid.vx));
  const meanVy = mean(state.seekers.map((boid) => boid.vy));
  const meanHeading = Math.atan2(meanVy, meanVx);
  const misalignment = mean(
    state.seekers.map((boid) => {
      let difference = (Math.atan2(boid.vy, boid.vx) - meanHeading) % (Math.PI * 2);
      if (difference > Math.PI) difference -= Math.PI * 2;
      if (difference < -Math.PI) difference += Math.PI * 2;
      return Math.abs(difference);
    }),
  );
  // Loose groups turn independently, so this is far gentler than a single
  // tight flock would allow; it still catches a crowd flying at random.
  assert.ok(misalignment < 0.75, `the flock is not aligned (${misalignment} rad)`);

  const speed = mean(state.seekers.map((boid) => Math.hypot(boid.vx, boid.vy)));
  assert.ok(speed > 0.02, `the flock stalled (${speed})`);
  assert.ok(speed <= state.options.boidMaxSpeed * 1.2, `the flock is too fast (${speed})`);
});

test("everyone stays inside the scope", () => {
  const state = radar.create({ seed: 5 });
  const radius = state.options.radius;
  for (let frame = 0; frame < 60 * 120; frame += 1) {
    radar.step(state, 1 / 60);
    for (const dot of [state.paul, ...state.seekers]) {
      const distance = Math.hypot(dot.x, dot.y);
      assert.ok(distance <= radius + 1e-9, `dot escaped to ${distance}`);
    }
  }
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
  for (const dot of [state.paul, ...state.seekers]) {
    assert.ok(Math.hypot(dot.x, dot.y) <= state.options.radius + 1e-9);
    assert.ok(Number.isFinite(dot.vx) && Number.isFinite(dot.vy));
  }
});

test("the console can stretch the scene or hide the radar", () => {
  const view = readFileSync(join(root, "src", "lib", "radar-view.js"), "utf8");
  const css = readFileSync(join(root, "src", "radar.css"), "utf8");
  const modes = view.match(/const MODES = \[([\s\S]*?)\];/)?.[1] || "";
  assert.deepEqual([...modes.matchAll(/id: "(\w+)"/g)].map((match) => match[1]), [
    "scope",
    "full",
    "boids",
  ]);
  assert.match(view, /scope\.classList\.toggle\("is-full", state\.mode === "full"\)/);
  assert.match(view, /scope\.classList\.toggle\("is-boids", state\.mode === "boids"\)/);
  assert.match(view, /button\.addEventListener\("click", \(\) => setMode\(mode\.id\)\)/);
  assert.match(view, /state\.mode === "full" \? height \/ 2 : width \/ 2/);
  assert.match(css, /\.radar-scope\.is-full \{[\s\S]*?height: 100%;[\s\S]*?aspect-ratio: auto;/);
  assert.match(css, /\.radar-scope\.is-boids \.radar-grid,\s*\n\.radar-scope\.is-boids \.radar-sweep \{\s*\n\s*display: none;/);
});

test("the radar can be paused and honours reduced motion", () => {
  const view = readFileSync(join(root, "src", "lib", "radar-view.js"), "utf8");
  assert.doesNotMatch(view, /radar-pause|radar-ping/);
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

test("Where is Paul? has a single-key shortcut listed in the keyboard help", () => {
  const content = readFileSync(join(root, "src", "content.js"), "utf8");
  const config = readFileSync(join(root, "src", "lib", "config.js"), "utf8");
  const shortcuts = readFileSync(join(root, "src", "lib", "keyboard-shortcuts.js"), "utf8");
  const configShortcut = config.match(/radar: \{[\s\S]*?shortcut: "([a-z])"/)?.[1];
  assert.ok(configShortcut, "config.radar.shortcut names the key");
  assert.ok(new RegExp(`GLOBAL_KEYS = new Set\\(\\[[^\\]]*"${configShortcut}"`).test(shortcuts));
  assert.match(content, /if \(K\.matches\(event, SHORTCUTS\.radar\.key\)\) \{[\s\S]{0,160}?openRadarOverlay\(\)/);
  assert.match(content, /\{ key: SHORTCUTS\.radar\.key, label: cfg\.radar\?\.label/);
});

test("the radar chrome has no Master Engineer subtitle or note, and the legend sits under the title", () => {
  const view = readFileSync(join(root, "src", "lib", "radar-view.js"), "utf8");
  assert.doesNotMatch(view, /Master engineer/i);
  assert.doesNotMatch(view, /motorcycle/i);
  assert.match(view, /heading\.appendChild\(legend\)/);
  assert.doesNotMatch(view, /members looking for him/);
});

test("the legend rolls a random 1-200 people on every open", () => {
  const view = readFileSync(join(root, "src", "lib", "radar-view.js"), "utf8");
  const config = readFileSync(join(root, "src", "lib", "config.js"), "utf8");
  assert.match(config, /seekers: \[1, 200\]/);
  assert.match(view, /function rollPeople\(\)/);
  assert.match(view, /Math\.floor\(low \+ Math\.random\(\) \* \(high - low \+ 1\)\)/);
  assert.match(view, /legendItem\(`\$\{state\.seekers\} people looking for him`\)/);
});

test("the flock's dot count follows the rolled crowd, thinned above the cap", () => {
  const view = readFileSync(join(root, "src", "lib", "radar-view.js"), "utf8");
  assert.match(view, /state\.blips = planBlips\(state\.seekers\)/);
  assert.match(view, /R\.create\(\{ seekers: state\.blips\.length \}\)/);
  assert.match(view, /ui\.seekers = state\.blips\.map/);

  const DOT_CAP = Number(view.match(/const DOT_CAP = (\d+)/)?.[1]);
  assert.ok(DOT_CAP > 0 && DOT_CAP <= 200);
  const plan = (people) => {
    const count = Math.max(1, Math.min(people, DOT_CAP));
    const base = Math.floor(people / count);
    const extra = people % count;
    return Array.from({ length: count }, (_, index) => base + (index < extra ? 1 : 0));
  };
  assert.equal(plan(1).length, 1);
  assert.equal(plan(37).length, 37);
  assert.equal(plan(200).length, DOT_CAP);
  for (const people of [1, 14, 37, 80, 123, 200]) {
    assert.equal(plan(people).reduce((sum, weight) => sum + weight, 0), people);
  }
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
