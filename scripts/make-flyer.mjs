#!/usr/bin/env node
/**
 * Renders the flyer for the store listing: a header, the feature list and a
 * QR code to the listing, as a small tile printed six times on one A4 sheet.
 *
 * docs/flyer.md holds the copy (headline, note, features, listing URL) and
 * scripts/flyer.template.html the tile's layout; this script fills in the QR
 * code, repeats the tile and writes
 *
 *   docs/flyer/flyer.html   open it, or print it from a browser (A4 portrait)
 *   docs/flyer/flyer.pdf    the ready-to-print file (headless Chrome)
 *
 * The QR code is generated from the listing URL on every run rather than kept
 * as an image, so it cannot drift from the link. `qrencode -t SVG` needs the
 * Homebrew package (brew install qrencode).
 *
 * Usage: npm run flyer                  A4, 6 tiles per sheet (2 × 3)
 *        npm run flyer -- --count=12    another multiple of the 2 columns
 *        npm run flyer -- --html-only  skip the PDF
 *        npm run flyer -- --pdf-only   skip the HTML
 *
 * Both outputs are generated and gitignored; edit docs/flyer.md for the copy
 * and the template for the layout.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATE = join(ROOT, "scripts", "flyer.template.html");
const OUT_DIR = join(ROOT, "docs", "flyer");
const OUT_HTML = join(OUT_DIR, "flyer.html");
const OUT_PDF = join(OUT_DIR, "flyer.pdf");

/** The copy lives in docs/flyer.md between these markers; change it there. */
export const COPY_FILE = join(ROOT, "docs", "flyer.md");
const COPY_START = "<!-- flyer:start -->";
const COPY_END = "<!-- flyer:end -->";
const NOTE = /^Note:\s*(.+)$/;
const FEATURE = /^- \*\*(.+?)\*\*\s*(?:[—–-]\s*(.*))?$/;
const URL_LINE = /^URL:\s*(\S+)$/;

/**
 * Parses the flyer's copy block: a `# Heading`, a `Note:` paragraph, one
 * `- **Feature** — detail` bullet per line and the listing `URL:` whose QR
 * code is drawn. Throws with a line number rather than render something
 * half-filled.
 */
export function parseCopy(markdown) {
  const start = markdown.indexOf(COPY_START);
  const end = markdown.indexOf(COPY_END);
  if (start < 0 || end < start) throw new Error(`docs/flyer.md has no ${COPY_START} … ${COPY_END} block`);
  const copy = { title: "", intro: "", features: [], storeUrl: "" };
  markdown.slice(start + COPY_START.length, end).split("\n").forEach((line, index) => {
    const text = line.trim();
    if (!text) return;
    let match;
    if (text.startsWith("# ")) copy.title = text.slice(2).trim();
    else if ((match = NOTE.exec(text))) copy.intro = match[1].trim();
    else if ((match = FEATURE.exec(text))) copy.features.push([match[1].trim(), (match[2] ?? "").trim()]);
    else if ((match = URL_LINE.exec(text))) copy.storeUrl = match[1];
    else throw new Error(`docs/flyer.md copy block, line ${index + 1}: cannot read "${text}"`);
  });
  for (const key of ["title", "storeUrl"]) {
    if (!copy[key]) throw new Error(`docs/flyer.md copy block has no ${key === "title" ? "# Heading" : "URL:"}`);
  }
  if (!copy.features.length) throw new Error("docs/flyer.md copy block has no feature bullets");
  return copy;
}

/** Tiles per A4 sheet (two columns, three rows); must stay even. */
export const TILES = 6;

/** Browsers to print with, in order; the first one that exists wins. */
const BROWSERS = ["/Applications", join(process.env.HOME ?? "", "Applications"), join(process.env.HOME ?? "", "Casks")].flatMap(
  (dir) => [
    join(dir, "Google Chrome.app/Contents/MacOS/Google Chrome"),
    join(dir, "Chromium.app/Contents/MacOS/Chromium"),
    join(dir, "Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
    join(dir, "Brave Browser.app/Contents/MacOS/Brave Browser"),
  ],
).concat(["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]);

export function findBrowser() {
  return process.env.CHROME_PATH ?? BROWSERS.find((path) => existsSync(path));
}

/**
 * The QR code as an inline SVG, drawn with qrencode at error correction M and
 * a 4-module quiet zone. qrencode emits a `width="5.19cm"`-style size and
 * `preserveAspectRatio="none"`, which lets a CSS-sized box stretch the modules;
 * both are dropped so the code scales cleanly to any box.
 */
export function qrSvg(url, run = execFileSync) {
  const svg = run("qrencode", ["-t", "SVG", "-l", "M", "-m", "4", "-o", "-", url], {
    encoding: "utf8",
  });
  return svg.replace(/<svg[^>]*>/, (tag) => tag.replace(/\s(width|height)="[^"]*"/g, "").replace(/\spreserveAspectRatio="[^"]*"/, ""));
}

/** The template with every `{{NAME}}` replaced; an unknown placeholder throws. */
export function render(template, values) {
  const used = new Set();
  const html = template.replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => {
    if (!(name in values)) throw new Error(`flyer.template.html uses {{${name}}}, which is not defined`);
    used.add(name);
    return values[name];
  });
  for (const name of Object.keys(values)) {
    if (!used.has(name)) throw new Error(`{{${name}}} is defined but not used by flyer.template.html`);
  }
  return html;
}

/** One tile: the headline, the note, the feature list, the link and the QR code. */
export function flyerTile({ title, intro, features, storeUrl, qr }) {
  const items = features.map(([name, rest]) => `<li><strong>${name}</strong> — <em>${rest}</em></li>`).join("\n");
  const link = new URL(storeUrl);
  return `<article class="flyer">
    <header><h1>${title}</h1></header>
    <ul>
${items}
    </ul>
    <p class="intro">${intro}</p>
    <p class="link">Scan the code or search <span>${link.host}</span></p>
    <div class="qr">${qr}</div>
  </article>`;
}

function values({ count, copy }) {
  const qr = qrSvg(copy.storeUrl);
  return {
    FLYERS: Array.from({ length: count }, () => flyerTile({ ...copy, qr })).join("\n"),
  };
}

function printPdf(browser) {
  const profile = mkdtempSync(join(tmpdir(), "onejob-flyer-"));
  try {
    execFileSync(
      browser,
      [
        "--headless",
        "--disable-gpu",
        "--no-pdf-header-footer",
        `--user-data-dir=${profile}`,
        `--print-to-pdf=${OUT_PDF}`,
        "--virtual-time-budget=1000",
        pathToFileURL(OUT_HTML).href,
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
}

function main(argv) {
  const htmlOnly = argv.includes("--html-only");
  const pdfOnly = argv.includes("--pdf-only");
  const count = Number(argv.find((arg) => arg.startsWith("--count="))?.slice(8) ?? TILES);
  if (htmlOnly && pdfOnly) throw new Error("--html-only and --pdf-only exclude each other");
  if (!Number.isInteger(count) || count < 2 || count % 2) throw new Error("--count must be an even number, 2 or more");

  const browser = pdfOnly ? findBrowser() : undefined;
  if (pdfOnly && !browser) throw new Error("No Chrome-family browser found; set CHROME_PATH or run --html-only");

  const copy = parseCopy(readFileSync(COPY_FILE, "utf8"));
  const html = render(readFileSync(TEMPLATE, "utf8"), values({ count, copy }));
  mkdirSync(OUT_DIR, { recursive: true });
  if (!pdfOnly) writeFileSync(OUT_HTML, html);
  if (!htmlOnly) {
    const printable = browser ?? findBrowser();
    if (!printable) {
      console.warn("No Chrome-family browser found; wrote the HTML only (set CHROME_PATH to print the PDF).");
      return;
    }
    printPdf(printable);
    console.log(`PDF:  ${OUT_PDF} (${Math.round(statSync(OUT_PDF).size / 1024)} kB)`);
  }
  if (!pdfOnly) console.log(`HTML: ${OUT_HTML} (A4, ${count} tiles)`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
