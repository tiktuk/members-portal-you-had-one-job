import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

import { parseChangelog, render } from "../scripts/make-release-notes.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const src = join(root, "src");

const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
const generated = readFileSync(join(src, "lib", "release-notes.js"), "utf8");
const manifest = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));
const viewSource = readFileSync(join(src, "lib", "release-notes-view.js"), "utf8");

function loadData() {
  const context = vm.createContext({});
  vm.runInContext(generated, context, { filename: "lib/release-notes.js" });
  return context.OneJobReleaseNotes;
}

function loadView() {
  const context = vm.createContext({});
  vm.runInContext(viewSource, context, { filename: "lib/release-notes-view.js" });
  return context.OneJobReleaseNotesView;
}

test("the generated notes match the changelog exactly", () => {
  assert.equal(render(parseChangelog(changelog)), generated, "run `npm run notes`");
});

test("every changelog release is present with date and sections", () => {
  const data = loadData();
  assert.ok(data.releases.length > 0);
  for (const release of data.releases) {
    assert.match(release.version, /^\d+\.\d+\.\d+$/);
    assert.match(release.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(release.sections.length > 0, `${release.version} has no sections`);
    for (const section of release.sections) {
      assert.ok(section.bullets.length > 0, `${release.version} ${section.name} is empty`);
      for (const bullet of section.bullets) assert.ok(bullet.trim().length > 0);
    }
  }
});

test("the newest release matches the manifest version and has a summary", () => {
  const data = loadData();
  assert.equal(data.releases[0].version, manifest.version);
  assert.ok(
    data.releases[0].summary.length > 0,
    "the newest release needs **Summary** bullets in CHANGELOG.md — the what's-new dialog reads them",
  );
});

test("releases are newest-first and summaries are strings", () => {
  const view = loadView();
  const data = loadData();
  for (let index = 1; index < data.releases.length; index += 1) {
    assert.ok(
      view.versionCompare(data.releases[index - 1].version, data.releases[index].version) > 0,
      `${data.releases[index - 1].version} should sort before ${data.releases[index].version}`,
    );
  }
  for (const release of data.releases) {
    for (const bullet of release.summary) assert.equal(typeof bullet, "string");
  }
});

test("versionCompare orders numerically, not lexically", () => {
  const view = loadView();
  assert.ok(view.versionCompare("1.10.0", "1.9.9") > 0);
  assert.equal(view.versionCompare("1.2.0", "1.2.0"), 0);
  assert.ok(view.versionCompare("1.2.0", "1.2.1") < 0);
  assert.ok(view.versionCompare("2.0.0", "1.99.99") > 0);
});

test("releasesAfter keeps only newer versions, or the newest when unspecified", () => {
  const view = loadView();
  const releases = [{ version: "1.2.0" }, { version: "1.1.0" }, { version: "1.0.0" }];
  // vm-realm arrays fail the prototype check of deepStrictEqual; compare
  // their joined contents instead.
  assert.equal(
    view.releasesAfter(releases, "1.1.0").map((release) => release.version).join(","),
    "1.2.0",
  );
  assert.equal(
    view.releasesAfter(releases, "1.0.0").map((release) => release.version).join(","),
    "1.2.0,1.1.0",
  );
  assert.equal(
    view.releasesAfter(releases, "").map((release) => release.version).join(","),
    "1.2.0",
  );
  assert.equal(view.releasesAfter(releases, "1.2.0").length, 0);
});

test("inlineMarkdown renders the changelog's inline markup and escapes HTML", () => {
  const view = loadView();
  assert.equal(view.inlineMarkdown("plain"), "plain");
  assert.equal(view.inlineMarkdown("**bold**"), "<strong>bold</strong>");
  assert.equal(view.inlineMarkdown("`code`"), "<code>code</code>");
  assert.equal(view.inlineMarkdown("*italic*"), "<em>italic</em>");
  assert.equal(
    view.inlineMarkdown("[text](https://example.com)"),
    '<a href="https://example.com" target="_blank" rel="noopener">text</a>',
  );
  assert.equal(view.inlineMarkdown("<script>"), "&lt;script&gt;");
  assert.equal(view.inlineMarkdown("[x](javascript:alert)"), "x");
});

test("summaryFor falls back to the Added bullets without a curated summary", () => {
  const view = loadView();
  assert.equal(view.summaryFor({ summary: ["curated"] }).join(","), "curated");
  assert.equal(
    view
      .summaryFor({
        summary: [],
        sections: [
          { name: "Fixed", bullets: ["fix"] },
          { name: "Added", bullets: ["feature"] },
        ],
      })
      .join(","),
    "feature",
  );
  assert.equal(view.summaryFor(null).length, 0);
});

test("the content script can open the release-notes page", () => {
  const resources = manifest.web_accessible_resources.flatMap((entry) => entry.resources);
  assert.ok(resources.includes("release-notes.html"));
  const html = readFileSync(join(src, "release-notes.html"), "utf8");
  assert.match(html, /<script src="lib\/release-notes\.js"><\/script>/);
  assert.match(html, /<script src="lib\/release-notes-view\.js"><\/script>/);
  assert.match(html, /<script src="release-notes\.js"><\/script>/);
});

test("the menu and the picker link to the release notes", () => {
  const content = readFileSync(join(src, "content.js"), "utf8");
  assert.match(content, /onejob-menu-action-notes/);
  assert.match(content, /kind: "notes"/);
  assert.match(content, /release-notes\.html/);
});
