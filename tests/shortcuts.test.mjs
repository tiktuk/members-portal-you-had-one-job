import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, "..", "src", "lib", "keyboard-shortcuts.js"), "utf8");
const context = vm.createContext({ console, URLSearchParams });
vm.runInContext(source, context, { filename: "lib/keyboard-shortcuts.js" });
const shortcuts = context.OneJobKeyboardShortcuts;

test("plain shortcuts accept only unmodified, non-repeating, non-composing keys", () => {
  assert.equal(shortcuts.matches({ key: "O" }, "o"), true);
  assert.equal(shortcuts.matches({ key: ",", code: "Comma" }, ","), true);
  assert.equal(shortcuts.matches({ key: ".", code: "Period" }, "."), true);
  for (const event of [
    { key: "o", altKey: true },
    { key: "o", ctrlKey: true },
    { key: "o", metaKey: true },
    { key: "o", shiftKey: true },
    { key: "o", repeat: true },
    { key: "o", isComposing: true },
    { key: "o", keyCode: 229 },
  ]) {
    assert.equal(shortcuts.matches(event, "o"), false);
  }
});

test("editable elements are detected through composed shadow paths", () => {
  const input = { tagName: "INPUT" };
  assert.equal(shortcuts.isEditableEvent({ composedPath: () => [input] }), true);
  assert.equal(
    shortcuts.isEditableEvent({ composedPath: () => [{ tagName: "SPAN", isContentEditable: true }] }),
    true,
  );
  assert.equal(shortcuts.isEditableEvent({ composedPath: () => [{ tagName: "BUTTON" }] }), false);
});

test("shortcut help includes concise descriptions of the extension features", () => {
  const titles = Array.from(shortcuts.FEATURE_GUIDE, (feature) => feature.title);
  assert.deepEqual(titles, [
    "Resources and pins",
    "Booking Overview",
    "Resource availability",
    "Resource Statistics",
    "Caro Week View",
    "Settings",
  ]);
  assert.ok(shortcuts.FEATURE_GUIDE.every((feature) => feature.description.length > 30));
  assert.ok(shortcuts.GLOBAL_KEYS.has("k"));
  assert.match(shortcuts.FEATURE_GUIDE[0].description, /press K to pin or unpin/i);
});

test("the One Job menu names quick pick and orders statistics before keyboard help", () => {
  const fullContent = readFileSync(join(here, "..", "src", "content.js"), "utf8");
  const content = fullContent.slice(fullContent.indexOf("function renderMenuContent"));
  const markers = [
    'cfg.nav.overviewLabel || "Booking Overview"',
    'cfg.nav.pickerLabel || "Quick Pick Resource"',
    'cfg.weekGrid?.label || "Caro Week View"',
    'cfg.weekGrid?.horizontalLabel || "Yannik Kiosk View"',
    'cfg.nav.resourcesLabel || "Resources"',
    'cfg.stats?.label || "Resource statistics"',
    'cfg.nav.helpLabel || "Keyboard shortcuts"',
    'cfg.nav.tourLabel || "Feature tour"',
  ];
  const positions = markers.map((marker) => content.indexOf(marker));
  assert.ok(positions.every((position) => position >= 0));
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
  for (const key of ["O", "P", "C", "Y", "S", "H"]) {
    assert.match(content, new RegExp(`hint: singleKeys \\? "${key}"`));
  }
  assert.doesNotMatch(content, /shortcutLabel\(SHORTCUTS\.(overview|stats)\)\s*,\s*\n\s*title:/);
});

test("C and Y open or select the vertical and horizontal week layouts", () => {
  const content = readFileSync(join(here, "..", "src", "content.js"), "utf8");
  const viewSource = readFileSync(join(here, "..", "src", "lib", "weekgrid-view.js"), "utf8");

  // The keys come from config.weekGrid so the tour and the keyboard help quote
  // the same ones; the defaults are still C and Y.
  assert.match(content, /week: parseShortcut\(cfg\.weekGrid\?\.shortcut \|\| "c"\)/);
  assert.match(content, /kiosk: parseShortcut\(cfg\.weekGrid\?\.horizontalShortcut \|\| "y"\)/);
  assert.match(content, /if \(K\.matches\(event, SHORTCUTS\.week\.key\)\) \{\n[\s\S]{0,260}?layout: "vertical"/);
  assert.match(content, /if \(K\.matches\(event, SHORTCUTS\.kiosk\.key\)\) \{\n[\s\S]{0,260}?layout: "horizontal"/);
  assert.match(
    content,
    /if \(activeOverlay\?\.kind === "week"\) \{\n\s*if \(layout\) activeOverlay\.view\?\.setLayoutMode\?\.\(layout\);/,
  );
  assert.match(content, /layout,\n\s*bookingCursor: options\.bookingCursor === true/);
  assert.match(viewSource, /state\.requestedLayout = normalizeLayoutMode\(options\.layout\)/);
  assert.match(viewSource, /weekGridLayout: requestedLayout/);
  assert.match(viewSource, /setLayoutMode,/);
  assert.match(viewSource, /duplicateGlobalKeys/);
});

test("calendar range shifts preserve the span and other query parameters", () => {
  const shifted = new URLSearchParams(shortcuts.shiftDateRange(
    "start=2026-11-02T00%3A00%3A00.000%2B00%3A00&end=2026-11-09T00%3A00%3A00.000%2B00%3A00&group=Machines%3A+CNC+&onejob-resource=42",
    7,
  ));
  assert.equal(shifted.get("group"), "Machines: CNC ");
  assert.equal(shifted.get("onejob-resource"), "42");
  assert.equal(new Date(shifted.get("start")).getDate(), 9);
  assert.equal(new Date(shifted.get("end")).getDate(), 16);
  assert.equal(shortcuts.shiftDateRange("start=bad&end=bad", 1), null);
});

test("dynamic pill shortcuts are unique and avoid global bindings", () => {
  const makeButton = (label, preferred = "") => ({
    dataset: { shortcutLabel: label, shortcutPreferred: preferred },
    title: "",
    attributes: {},
    getAttribute() {
      return "";
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
  });
  const buttons = [
    makeButton("Single resource", "i"),
    makeButton("Pinned"),
    makeButton("My bookings", "m"),
  ];
  shortcuts.assignShortcuts(buttons);
  const keys = buttons.map((button) => button.dataset.onejobShortcut);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(keys, ["i", "n", "m"]);
  assert.ok(keys.every((key) => !shortcuts.GLOBAL_KEYS.has(key)));
  assert.equal(buttons[0].attributes["aria-keyshortcuts"], "I");
});
