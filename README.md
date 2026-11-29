# Daniil Dovbii — Personal Records

Local portfolio with a record-store visual style and On Repeat Dashboard for personal Spotify listening history. English UI; shared design tokens, header and footer across all pages. Production can be deployed to Cloudflare Pages.

## Run

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Dev and preview bind to loopback only. The site has its own dependencies and lockfile. After cloning, use `npm ci` to install the pinned versions. Its source and build are independent of the logger repository.

```sh
npm test
npm run build
npm run preview
```

The default build uses the same read-only data endpoint as local Vite. For a self-contained static deployment, use the Cloudflare Pages build below.

## Cloudflare Pages

Connect the private repository using Pages Git integration. Set the production branch to `main`, the build command to `npm run build:pages`, and the output directory to `dist`. Use the repository root and set preview builds to **None**. Node is selected by `.node-version`.

In the **Production** build variables, add `USER_SHEET_ID` and the encrypted `GOOGLE_SERVICE_ACCOUNT_JSON`. Use a dedicated Google service account with Viewer access to the logging workbook. Keep these values out of Git and client-side Vite variables.

The Pages build reads all listening rows and metadata from Sheets, deduplicates plays by timestamp and bundles only dashboard data into `dist/data/listening.json`. The published file contains real listening timestamps and references Spotify artwork. If the source import fails, the build fails and the previous deployment remains active.

For the daily refresh, create a production Deploy Hook for `main` in **Settings → Build**. Save its URL in the GitHub Actions repository secret `CLOUDFLARE_PAGES_DEPLOY_HOOK`. The **Refresh Cloudflare Pages** workflow calls it daily at 07:17 Moscow time and can also be run manually. Verify the deployment in Cloudflare after the workflow accepts the request.

## Pages and source

- `/` — introduction and vinyl links to Projects and About & CV.
- `/projects` — personal project discography: On Repeat Dashboard.
- `/about` — experience, skills, education, certificates and contact links from the supplied CV. The original PDF stays private under ignored `data/`; no download is offered.
- `/spotify_dashboard` — real listening history, top-five artists/tracks/albums, repeat streak, album mosaic, weekly listening, Artist eras, activity and searchable library.

`src/content.js` holds portfolio content and the dashboard name. `src/main.jsx` owns navigation and the shared page shell. `src/design-system.css` holds shared tokens and controls; `style.css`, `portfolio.css` and `listening-story.css` cover their respective pages. See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

`src/listening-data.js` enriches listening events and handles UTC+3 dates. `src/listening-story.js` calculates the dashboard aggregates. `scripts/local-dashboard.mjs` serves the snapshot, removes duplicate timestamps in the response and selects Spotify artwork URLs. Original source rows remain intact.

Earlier drafts, the separate visual explorer and demo cover assets have been retired from the active project. Portfolio artwork is CSS/SVG; real album covers load from Spotify.

## Listening data

Opening or reloading `/spotify_dashboard` reads the configured Google Sheet and atomically updates ignored `data/dashboard.json` before showing the result. Concurrent page loads share one import. There are no startup imports, timers, focus listeners or background polling. If Google is unavailable, the last valid snapshot is shown with a cached indicator; without a saved copy, the page offers a retry. Demo listening history is never substituted.

The same importer is also available manually:

```sh
npm run data:refresh
```

Copy `.env.example` to `.env.local`, set `USER_SHEET_ID` explicitly, and place the existing service-account JSON at `secrets/service_account.json` (or set `GOOGLE_SERVICE_ACCOUNT_FILE`). These local files are ignored by Git. The workbook must be shared with that account. An optional `SPOTIFY_ENV_FILE` can load an alternative configuration; no external repository path is built into the importer. No registry discovery or automatic user selection is performed.

The importer uses the read-only Sheets scope. It does not run collection, write worksheets, refresh Spotify authorization or send notifications. It writes the validated snapshot atomically with owner-only permissions. Tokens and credentials never enter the browser payload. Import time and last collector sync remain separate fields. Do not commit `.env.local`, `secrets/` or `data/`.

Spotify source artwork URLs are retained in the snapshot. The API maps `i.scdn.co` URLs to Spotify's Fastly CDN for the same image ID; it never substitutes demo covers.

## Metrics and interactions

- Identical timestamps count once, keeping the first source row, even if track IDs differ. Different timestamps preserve repeated listens. Minute-precision source timestamps intentionally merge events sharing that minute.
- Minutes estimate catalog duration from cached full-track lengths, not measured listening time. Unknown durations are not imputed.
- Repeat streaks follow chronological events for the same track ID. Another track breaks a run; gaps alone do not. The earliest run wins ties; clipped date boundaries are identified.
- First logged plays use the earliest event in the full available log. They do not establish when the listener first discovered a track.
- Current Year is the local default and All time is the Pages default. Artist eras and the replay curve use the full log; the other charts follow the period filter. Dates and hours use UTC+3. Empty days mean no recorded events, not confirmed silence. Boundary buckets retain their actual dates.
- Artist eras stacks weekly play counts for up to seven artists ranked across the full log. Weekday minutes include days with no logged plays. The replay curve uses the full log; release charts use the selected period and album release metadata.
- The album mosaic shows up to 48 albums. Square sizes group play counts or estimated duration; their areas are not an exact proportional scale.
- Charts and small album covers expose details on hover and keyboard focus. Artist, album and track selection filters the library. Multi-year activity calendars show the last 366 days while totals and trends retain the full range.

Tests cover timestamp deduplication, timezone boundaries, enrichment, missing data, repeat streaks, periods, artist shares, snapshot conversion and artwork URL selection.
