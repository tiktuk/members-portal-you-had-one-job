# Flyer

A printable flyer for the store listing: a headline, a short note, the feature
list and a QR code that opens the listing on a phone. It is deliberately small —
six copies fit on one A4 sheet (two across, three down), so a batch is one page.

## Copy

This is the flyer's text. Edit it here; `npm run flyer` reads it from this file.
The lines between the two markers are parsed, so keep the markers and the
`Heading` / `Note:` / `- **Feature** — detail` / `URL:` shape.

<!-- flyer:start -->
# Members portal, you had one job

Note: Hi, I made a Chrome extension to make it easier to book resources and check the calendar, please try it out :) . Cheers, Tuk

- **Calendar by default** — and no hunting in the Filters menu
- **Pin machines** — favourites on every page
- **Quick pick** — type a machine or page and go
- **Caro Week View** — machines side by side
- **Yannik Kiosk View** — the same grid, sideways
- **Availability** — look 28 days ahead for busy/free
- **Overview** — book the gap, cancel, see yours
- **Keyboard Navigation** — book quickly without the mouse
- **Statistics** — a year's heatmap
- **Space events** — don't miss another community dinner
- **No location prompt** — and other useful settings
- **Find Paul** – self-explanatory
- **Chrome extension** – multiplatform
URL: https://chromewebstore.google.com/detail/members-portal-you-had-on/aihlalpjnkendifdcaganabhhlpbknbd
<!-- flyer:end -->

## Rendering

```bash
npm run flyer                      # docs/flyer/flyer.html and docs/flyer/flyer.pdf
npm run flyer -- --count=12        # more per sheet, a multiple of the 2 columns
open docs/flyer/flyer.pdf          # or open the .html and print it (A4, no header/footer)
```

`scripts/make-flyer.mjs` reads the copy above, renders `scripts/flyer.template.html`
(the tile's layout) and writes both outputs: the page is the sheet,
print-styled for A4, and the PDF is the ready-to-print file. Both are generated
and gitignored. The `URL:` line is also what the QR code encodes, so the code
cannot drift from the link.

The QR code is drawn into the page on every run (via `qrencode -t SVG -l M -m 4`;
`brew install qrencode`). If the script cannot find Chrome — it looks in
`/Applications`, `~/Applications` and `~/Casks` — point it at one:

```bash
CHROME_PATH="$HOME/Casks/Google Chrome.app/Contents/MacOS/Google Chrome" npm run flyer
```

Scan a printed copy with a phone before printing the batch.
