/**
 * Release notes rendering, shared by the standalone page (release-notes.html)
 * and the in-portal "what's new" dialog.
 *
 * The data comes from lib/release-notes.js (generated from CHANGELOG.md); this
 * module is hand-written. Loaded as a classic script by the content script,
 * the page and the tests — nothing here touches the DOM at load time.
 */
/* global OneJobReleaseNotes */
(() => {
  "use strict";

  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  /** Numeric semver-ish compare: 1.10.0 > 1.9.9. Negative, zero or positive. */
  function versionCompare(a, b) {
    const pa = String(a || "").split(".").map((part) => parseInt(part, 10) || 0);
    const pb = String(b || "").split(".").map((part) => parseInt(part, 10) || 0);
    for (let index = 0; index < Math.max(pa.length, pb.length); index += 1) {
      const diff = (pa[index] || 0) - (pb[index] || 0);
      if (diff) return diff;
    }
    return 0;
  }

  /** Releases newer than `fromVersion`, newest first. All of them when empty. */
  function releasesAfter(releases, fromVersion) {
    const list = Array.isArray(releases) ? [...releases] : [];
    list.sort((a, b) => versionCompare(b.version, a.version));
    if (!fromVersion) return list.slice(0, 1);
    const newer = list.filter((release) => versionCompare(release.version, fromVersion) > 0);
    return newer.length ? newer : [];
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * The changelog's inline markdown as HTML: **bold**, *italic*, `code` and
   * [links](https://…). Input is escaped first; only http(s) links survive.
   */
  function inlineMarkdown(text) {
    const pattern = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|\*([^*\n]+)\*/g;
    let html = "";
    let rest = String(text);
    let match = pattern.exec(rest);
    let last = 0;
    while (match) {
      html += escapeHtml(rest.slice(last, match.index));
      if (match[1] !== undefined) {
        const href = match[2];
        if (/^https?:\/\//.test(href)) {
          html += `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${escapeHtml(match[1])}</a>`;
        } else {
          html += escapeHtml(match[1]);
        }
      } else if (match[3] !== undefined) {
        html += `<strong>${escapeHtml(match[3])}</strong>`;
      } else if (match[4] !== undefined) {
        html += `<code>${escapeHtml(match[4])}</code>`;
      } else {
        html += `<em>${escapeHtml(match[5])}</em>`;
      }
      last = match.index + match[0].length;
      match = pattern.exec(rest);
    }
    html += escapeHtml(rest.slice(last));
    return html;
  }

  /**
   * The bullets a member should actually read. The curated summary when the
   * changelog has one, otherwise the first few bullets of the first section
   * that has any (preferring Added, since new features matter most).
   */
  function summaryFor(release, fallbackCount = 4) {
    if (!release || typeof release !== "object") return [];
    if (Array.isArray(release.summary) && release.summary.length) return release.summary;
    const sections = Array.isArray(release.sections) ? release.sections : [];
    const order = ["Added", "Changed", "Fixed", "Removed"];
    const sorted = [...sections].sort(
      (a, b) => order.indexOf(a.name) - order.indexOf(b.name),
    );
    for (const section of sorted) {
      if (Array.isArray(section.bullets) && section.bullets.length) {
        return section.bullets.slice(0, fallbackCount);
      }
    }
    return [];
  }

  /** "2026-11-26" -> "26 November 2026". Falls back to the raw string. */
  function formatDate(date) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ""));
    if (!match) return String(date || "");
    const day = parseInt(match[3], 10);
    const month = MONTHS[parseInt(match[2], 10) - 1];
    return month ? `${day} ${month} ${match[1]}` : String(date);
  }

  function bulletList(doc, bullets, className) {
    const list = doc.createElement("ul");
    if (className) list.className = className;
    for (const bullet of bullets) {
      const item = doc.createElement("li");
      item.innerHTML = inlineMarkdown(bullet);
      list.appendChild(item);
    }
    return list;
  }

  function releaseBody(doc, release) {
    const fragment = doc.createDocumentFragment();
    const summary = summaryFor(release);
    if (summary.length) {
      fragment.appendChild(bulletList(doc, summary, "notes-summary"));
    }
    for (const section of release.sections || []) {
      if (!section.bullets?.length) continue;
      const heading = doc.createElement("h3");
      heading.className = "notes-section-title";
      heading.textContent = section.name;
      fragment.appendChild(heading);
      fragment.appendChild(bulletList(doc, section.bullets, "notes-bullets"));
    }
    return fragment;
  }

  /**
   * The standalone page: every release, the newest expanded, the rest behind
   * a disclosure. `version` is the running extension's version for the header.
   */
  function mountPage(root, { version = "" } = {}) {
    const doc = root.ownerDocument || document;
    const releases = Array.isArray(globalThis.OneJobReleaseNotes?.releases)
      ? globalThis.OneJobReleaseNotes.releases
      : [];

    const header = doc.createElement("header");
    header.className = "notes-header";
    const icon = doc.createElement("img");
    icon.src = "icons/icon-48.png";
    icon.alt = "";
    icon.width = 40;
    icon.height = 40;
    const headerText = doc.createElement("div");
    const title = doc.createElement("h1");
    title.textContent = "Release notes";
    const subtitle = doc.createElement("p");
    subtitle.textContent = version
      ? `Members portal, you had one job · v${version}`
      : "Members portal, you had one job";
    headerText.append(title, subtitle);
    header.append(icon, headerText);

    const main = doc.createElement("main");
    main.className = "notes-main";
    if (!releases.length) {
      const empty = doc.createElement("p");
      empty.className = "notes-empty";
      empty.textContent = "No release notes are bundled with this build.";
      main.appendChild(empty);
    }
    releases.forEach((release, index) => {
      const details = doc.createElement("details");
      details.className = "notes-release";
      if (index === 0) details.open = true;

      const summary = doc.createElement("summary");
      const name = doc.createElement("span");
      name.className = "notes-version";
      name.textContent = release.version;
      const date = doc.createElement("span");
      date.className = "notes-date";
      date.textContent = formatDate(release.date);
      summary.append(name, date);
      details.appendChild(summary);

      details.appendChild(releaseBody(doc, release));
      main.appendChild(details);
    });

    root.replaceChildren(header, main);
  }

  /**
   * The in-portal "what's new" dialog, shown once after an update. Built like
   * the keyboard-shortcuts dialog: a native <dialog> with the same base class
   * (so the shortcut handlers treat it as a dialog) plus its own for the
   * release-notes specifics.
   *
   * @param {{
   *   versions: object[], fromVersion?: string, notesUrl?: string,
   *   onClose?: () => void,
   * }} options
   */
  function openWhatsNew({ versions, fromVersion = "", notesUrl = "", onClose } = {}) {
    if (typeof document === "undefined" || !document.body) return null;
    const list = (Array.isArray(versions) ? versions : []).slice(0, 3);
    if (!list.length) return null;
    const single = list.length === 1;

    const dialog = document.createElement("dialog");
    dialog.className = "onejob-keyboard-dialog onejob-whatsnew-dialog";
    dialog.setAttribute("aria-labelledby", "onejob-whatsnew-title");

    const header = document.createElement("header");
    header.className = "onejob-keyboard-dialog-head";
    const title = document.createElement("h2");
    title.id = "onejob-whatsnew-title";
    title.textContent = single
      ? `What's new in ${list[0].version}`
      : `What's new since ${fromVersion || list[list.length - 1].version}`;

    const form = document.createElement("form");
    form.method = "dialog";
    const close = document.createElement("button");
    close.type = "submit";
    close.value = "close";
    close.className = "onejob-keyboard-close";
    close.setAttribute("aria-label", "Close release notes");
    close.textContent = "×";
    form.appendChild(close);
    header.append(title, form);
    dialog.appendChild(header);

    for (const release of list) {
      if (!single) {
        const heading = document.createElement("h3");
        heading.className = "onejob-whatsnew-version";
        heading.textContent = `${release.version} · ${formatDate(release.date)}`;
        dialog.appendChild(heading);
      }
      const bullets = bulletList(document, summaryFor(release), "onejob-whatsnew-list");
      dialog.appendChild(bullets);
    }

    const footer = document.createElement("div");
    footer.className = "onejob-whatsnew-footer";
    if (notesUrl) {
      const link = document.createElement("a");
      link.className = "onejob-whatsnew-more";
      link.href = notesUrl;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "Full release notes";
      // The notes are open in the new tab; the dialog has done its job.
      link.addEventListener("click", () => dialog.close());
      footer.appendChild(link);
    } else {
      footer.appendChild(document.createElement("span"));
    }
    const doneForm = document.createElement("form");
    doneForm.method = "dialog";
    const done = document.createElement("button");
    done.type = "submit";
    done.value = "close";
    done.className = "onejob-whatsnew-done";
    done.autofocus = true;
    done.textContent = "Got it";
    doneForm.appendChild(done);
    footer.appendChild(doneForm);
    dialog.appendChild(footer);

    let closed = false;
    dialog.addEventListener("close", () => {
      if (closed) return;
      closed = true;
      dialog.remove();
      if (typeof onClose === "function") onClose();
    });

    document.body.appendChild(dialog);
    try {
      dialog.showModal();
    } catch {
      /* Fall through to the non-modal fallback below. */
    }
    let modal = true;
    try {
      modal = dialog.matches(":modal");
    } catch {
      /* Old engines without :modal still modal dialogs normally. */
    }
    if (!modal) {
      if (!dialog.open) dialog.open = true;
      dialog.classList.add("onejob-keyboard-dialog-fallback");
    }
    return dialog;
  }

  globalThis.OneJobReleaseNotesView = {
    mountPage,
    openWhatsNew,
    versionCompare,
    releasesAfter,
    summaryFor,
    inlineMarkdown,
    formatDate,
  };
})();
