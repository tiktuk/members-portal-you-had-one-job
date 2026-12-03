/* global chrome, OneJobReleaseNotesView */
(() => {
  "use strict";

  let version = "";
  try {
    version = chrome?.runtime?.getManifest?.().version || "";
  } catch {
    /* Opened outside the extension (tests); the header just skips the version. */
  }
  OneJobReleaseNotesView.mountPage(document.body, { version });
})();
