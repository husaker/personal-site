# Personal Records

The home page is the visual source for the whole portfolio. Shared tokens and controls live in `src/design-system.css`; `style.css` owns the home poster, `portfolio.css` the project and CV sleeves, and `listening-story.css` the listening dashboard.

## Palette

- Green `#5ADA3F`: home record sleeves, the About header, listening overview and active data intensity.
- Ink `#11130C`: text, rules, vinyl and the featured repeat record.
- Paper `#E8E2CD`: page backgrounds across the portfolio and reversed text on ink.
- Orange `#F16D40`: record-label accent and hover emphasis.
- Neutral text and separators use the shared muted and line tokens.

All layout surfaces are opaque. No glass, backdrop blur, translucent cards, decorative gradients or soft panel shadows. Vinyl grooves are artwork; continuous color scales are quantitative data encodings. They are the exceptions to flat fills.

## Typography

- `--font-display`: Bodoni 72 / Didot / Georgia. Page titles, section titles and headline numbers.
- `--font-body`: Arial / Helvetica. Paragraphs, track and artist names, CV achievements.
- `--font-mono`: Courier New / Courier. Controls, catalogue metadata, dates and chart axes.
- `--font-stamp`: Impact / Arial Narrow, reserved for the home poster stamp.

Do not create a new font stack or page-specific palette. Use the same title family throughout; visual differences come from scale and layout.

## Composition

- Every portfolio route uses the same SiteHeader and Footer from the app shell: brand, Projects/About navigation and contact icons above; copyright, INDEPENDENTLY CURIOUS. and SAY HELLO below. Shared gutters, rules and vertical spacing have no page-specific variants.
- One shared page width: 1240px, expanding to 1320px on large screens, with shared responsive gutters.
- Two-pixel ink rules divide chapters; one-pixel neutral rules divide rows.
- Square, outlined controls; selected controls reverse ink and paper.
- Green overview = the whole listening period. Ink repeat sleeve = one featured record. Unframed paper galleries/charts/tables = exploration and detail.
- Mosaic tiles stay square and clip their contents. Small covers show a readable opaque tooltip beside the tile, also available on keyboard focus. Larger covers use bounded captions with font sizes derived from their container width.
- Album artwork supplies its own color. It does not define a new UI theme.
- Keep explanations in the collapsed data notes. Visible text should identify data or enable a decision.

Home, Projects, About & CV and the listening dashboard share this system.
