# Travel Otter

An offline-ready PWA guide to Warsaw’s Old Town — handpicked places, unique
local experiences, a recommended two-day itinerary you can add a day at a time
to fit your dates, and the practical bits that make a stay easy.

> **40 handpicked places · date-driven itinerary · 6 sides of the city**

## What it does

- **Explore** — a curated shortlist of 40 places across Sights, Museums, Events,
  Food & drink, Outdoors and Offbeat. Places already added to the plan carry a
  Planned badge and day/time, and a Hide planned toggle removes them from
  Explore and the map. Filter by category, free entry or favourites, and search
  without worrying about Polish diacritics (`paczki` finds `pączki`). Each place
  detail links to its official page where one exists and to a single navigation
  link that searches for the place by name and address: Google Maps on desktop,
  Apple Maps on iOS and the phone’s default maps app (`geo:`) on Android.
- **Events** — dated events appear as their own category with their fixed date,
  timed programme and venue. The listings are **Gurudev’s Masterclass** (6 Jan
  2027, Sheraton Grand Warsaw), **Warszawska Orkiestra Sentymentalna’s New
  Year’s Concert** (4 Jan, Teatr Roma), **Męskie Brzmienia** (5 Jan, Teatr Roma)
  and **Orszak Trzech Króli** (6 Jan, 12:00 from the Copernicus Monument).
  Adding an event to the plan pre-fills its suggested start and keeps the fixed
  date visible on the timeline.
- **Favourites** — save any place with the heart button, review them with the
  Favourites filter, and keep them across visits.
- **Trip dates & plan** — set a first and last day in the Trip tab or from the
  shared Trip dates dialog opened by Explore’s state-aware CTA and setup
  checklist actions; every date in between becomes a schedulable day. The Plan
  tab shows those dates read-only and links back to Trip to change them. The
  itinerary starts blank; the recommended 12-stop route is opt-in from the Plan
  page or the Explore checklist, either as Day 1 (Old Town, a vegetarian
  milk-bar lunch, Royal Castle, POLIN and the Vistula) or both days (adding
  Kanonia, Saxon Garden, the Palace of Culture terrace, Blikle, Łazienki,
  Fotoplastikon and the Neon Museum). Add any place to any trip date, pick a
  start time, and get warnings for overlaps, weekday closures, free-entry days
  and fixed-date events. Shortening the trip never deletes stops — anything
  outside the range stays in an “Outside your trip dates” tray. Extra ideas for
  Day 3+ include Wilanów, the Rising Museum, Copernicus, Museum of Warsaw, the
  BUW rooftop, Praga and Highline. Every stop can be moved, removed (with Undo)
  or restored to the recommended plan.
- **Spend & walking estimates** — the plan totals food and entry costs (with
  free-day picks flagged), counts no-ticket stops, estimates walking distance
  and flags longer hops for transit.
- **Złoty or euros** — the header toggle switches every price (badges, price
  notes, plan totals, transport fares) between PLN and EUR. Amounts stay stored
  once, in PLN; a single stored EUR→PLN rate converts them at display time. The
  rate refreshes at most once per day from a keyless public API (see
  [Currency conversion](#currency-conversion)) and keeps working offline from
  the last stored rate.
- **Guided first run** — the Explore hero adapts to what is still missing,
  prompting for trip dates, then a hotel, then opening your plan. A dismissible
  “Set up your trip” checklist tracks dates, hotel, flights and the starting
  plan with direct actions and hides itself once everything is complete.
- **Trip tab — dates, hotel & flights** — trip dates, hotel and flight
  management live together in their own tab. Pin a hotel by searching for a
  Warsaw address, using your current location or dropping a pin on the map; see
  the closest places to your base; and add incoming and outgoing flights with
  flight number, Warsaw airport (Chopin WAW / Modlin WMI), the other city or
  airport, date, local departure/arrival times and optional notes. Edit, delete
  (with Undo) and everything persists locally.
- **Shareable trip links** — share the current plan as a compact, self-contained
  link. The link opens a read-only shared trip (no local data is changed); the
  recipient can import it with **Add missing stops** or **Replace my trip**,
  both undoable. Trip dates are included automatically, while hotel and flights
  are opt-in checkboxes; the link lives in the URL fragment, travels as a
  compressed binary payload, and is never uploaded to a server. Anyone holding a
  link can decode what it includes — it is not encrypted.
- **Airport autocomplete** — the From/To field suggests from **622 European
  airports** (including Cyprus and Turkey) with IATA code, airport name, city
  and country. It is keyboard-navigable (arrow keys, Enter, Escape closes just
  the list) and supports popular hubs on focus, IATA/city/name/country search
  without diacritics, and manual free-text fallback. The airport index loads
  lazily in its own chunk only when a flight dialog opens: **38.3 kB raw / 13.2
  kB gzip**, still precached for offline use — negligible vs. the main bundle.
- **Interactive map** — OpenStreetMap tiles, custom category pins, marker
  clustering for the dense Old Town, a hotel pin with a permanent label,
  Polish-friendly search, filters, a synced place list, quick
  add-to-plan/details actions and a “Pin your hotel” card when no base is set.
  The map and plan link back to the Trip tab for hotel changes.
- **Essentials** — getting around (walking, trams, buses, metro, tickets,
  Veturilo bikes, taxis), Chopin and Modlin airport arrivals, ticket prices, a
  free-day cheat sheet, closure traps, money, Sundays and holidays, alcohol
  rules, safety, plug/water info, Polish phrases and linked sources.
- **Installable PWA** — app manifest, icons, install screenshots, precached app
  shell/fonts/icons and runtime-cached map tiles. A dismissible footer card
  opens the native install prompt or shows the iOS Share hint; the guide,
  favourites, hotel, flights and plan all work offline after the first visit.

## Tech stack

- [React 19](https://react.dev/) +
  [TypeScript](https://www.typescriptlang.org/) + [Vite 8](https://vite.dev/)
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (Workbox `generateSW`,
  prompted update, precache + runtime caching)
- [Leaflet](https://leafletjs.com/) +
  [Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster)
- [lucide-react](https://lucide.dev/) icons
- Self-hosted [Fraunces](https://fonts.google.com/specimen/Fraunces) and
  [DM Sans](https://fonts.google.com/specimen/DM+Sans) via Fontsource (no
  external font requests)
- Hand-built CSS design system (no CSS framework), custom SVG hero illustration
  and otter app icon
- [Vitest](https://vitest.dev/) for unit tests,
  [Playwright](https://playwright.dev/) +
  [axe-core](https://github.com/dequelabs/axe-core) for end-to-end, PWA/offline,
  responsive and accessibility tests

## Quick start

Requires Node.js 24 (see `.nvmrc`).

```bash
npm install
npm run dev        # local dev server (service worker is production-only)
npm run build      # type-check + production build + service worker
npm run preview    # serve the production build at http://127.0.0.1:4173
```

To see the PWA behaviour (install prompt, offline reload), use `npm run preview`
rather than `npm run dev`.

### Quality checks

```bash
npm run check          # format, lint, type-check and unit tests
npm run check:full     # adds repo/audit/build/coverage/e2e checks
npm run format         # apply Prettier formatting
npm run lint:fix       # apply ESLint fixes
npm run type-check     # tsc --noEmit
npm test               # 171 unit tests (schedule, cost totals, walking, flights, airports, geocoding, currency, maps, PWA, sharing)
npm run test:coverage  # unit tests with coverage thresholds
npm run test:e2e       # 41 Playwright tests (Chromium)
npm run audit          # fail on moderate or higher npm advisories
```

Husky runs Prettier and ESLint on staged files before each commit, checks the
Conventional Commits message, and runs the type-check before push.
`npm run check:full` also needs `actionlint`, `zizmor`, and `lychee` on `PATH`
for the workflow and documentation checks.

The Playwright suite covers:

1. Explore filters, diacritic-insensitive search and persisted favourites
2. Adding, moving, conflict-warning, persisting and undoing/removing a planned
   stop
3. Trip tab: hotel search (empty/error states), closest places, estimates, map
   picking and persistence
4. Trip tab: adding, validating, editing, persisting, undoing and deleting
   incoming/outgoing flights, including airport autocomplete (Escape,
   arrow/Enter selection, popular list, diacritic-insensitive search)
5. Map clusters, list selection, detail/schedule dialogs, navigation links and
   empty filter state
6. Essentials content and in-page navigation
7. Dated events: Gurudev’s 6 Jan masterclass event card, venue, full schedule,
   suggested 11:00 slot, conflict warnings and map selection
8. Automated WCAG A/AA checks with axe on every tab and the hotel, flight,
   schedule and detail dialogs
9. Version display, manifest/icon checks, service-worker control and a full
   offline reload + deep link
10. No horizontal overflow at 320, 768, 1024 and 1440 px, plus mobile/desktop
    nav switching
11. Currency toggle: switching to EUR converts badges, plan totals and fares
    from the one stored rate, persists across reloads, and switching back
    restores PLN
12. Shareable trip links: build a link with opt-in hotel/flights, open it in a
    fresh context as a read-only shared trip with no local writes, import with
    Undo, resolve an existing-trip conflict, and check share/import axe audits

`npm run test:e2e` builds and previews the app automatically. If a preview
server is already running on port 4173 it is reused.

### Regenerating assets (optional)

```bash
npm run icons        # regenerate favicon + PNG icons from the otter SVG source
npm run airports     # refresh src/data/airports.ts from OurAirports public-domain data
npm run preview      # in another terminal
npm run screenshots  # regenerate the manifest install-prompt screenshots
```

## Deploying to GitHub Pages

Yes — GitHub Pages works well for this app: it serves static files over HTTPS
(so the service worker, install prompt, offline cache and geolocation all work),
and hash routing means no SPA rewrite/404 fallback is needed. A workflow is
included at `.github/workflows/publish-to-pages.yml`.

1. Push the repo to GitHub with `main` as the default branch.
2. In the repository, open **Settings → Pages → Build and deployment** and set
   **Source** to **GitHub Actions**.
3. Configure the GitHub App secrets `RELEASE_APP_ID` and
   `RELEASE_APP_PRIVATE_KEY` (the app needs contents, issues and pull requests
   write permissions), then cut a release by merging the release-please PR (see
   [Releasing](#releasing)). Merging it creates the `vX.Y.Z` tag and GitHub
   Release with a `travel-otter-vX.Y.Z-pages.zip` asset attached.
4. Run **Actions → Publish to Pages → Run workflow** from `main` and enter the
   release tag (for example `v0.1.0`). The workflow downloads that release asset
   and deploys it to GitHub Pages without rebuilding.
5. To roll back, run **Actions → Publish to Pages → Run workflow** with an older
   published release tag (for example `v1.2.3`). It deploys that release asset.
   The `github-pages` environment allows deployments only from `main` and `v*`
   tags.
6. Open the deployed URL shown by the workflow:
    - **Project site:** `https://<owner>.github.io/<repo>/` — the workflow
      passes `VITE_BASE_PATH=/<repo>/` automatically.
    - **User/org site:** `https://<owner>.github.io/` — if the repo is named
      `<owner>.github.io`, the workflow uses `/`.
    - **Custom domain:** set a repository variable `VITE_BASE_PATH` to `/` under
      **Settings → Secrets and variables → Actions → Variables** (a
      custom-domain Pages site is served at the root) and add the domain under
      Pages settings.

How it works:

- `vite.config.ts` reads `VITE_BASE_PATH` (default `/`), sets Vite’s `base`, and
  uses the same value for the manifest `start_url`, `scope` and `id`.
- `index.html` asset URLs are rewritten by Vite for the base path; the header
  logo uses `import.meta.env.BASE_URL`; Workbox precaches assets relative to the
  service-worker scope.
- `package.json`'s `version` is injected at build time as `__APP_VERSION__` and
  displayed in the footer. The release workflow fails if the tag does not match
  `v<package.json version>`.
- On release creation, `release-please.yml` runs `npm run build` and packages
  the static `dist/` output as `travel-otter-<tag>-pages.zip`, attached to the
  GitHub Release.
- `Publish to Pages` only downloads that release asset, uploads it with
  `actions/upload-pages-artifact` and deploys it with `actions/deploy-pages`. It
  never rebuilds the app, and releases never deploy automatically.

To test a project-site build locally (for example if your repo will be called
`travel-otter`):

```bash
VITE_BASE_PATH=/travel-otter/ npm run build
VITE_BASE_PATH=/travel-otter/ npx vite preview --host 127.0.0.1 --port 4174 --bypass-lock
# → http://127.0.0.1:4174/travel-otter/
```

`--bypass-lock` is only needed when another Vite preview server for this project
is already running. An unset `VITE_BASE_PATH` (the default for `npm run dev` /
`npm run preview`) builds for the root `/`.

## Releasing

Releases are automated with
[release-please](https://github.com/googleapis/release-please-action)
(`.github/workflows/release-please.yml`, `release-please-config.json` and
`.release-please-manifest.json`) on pushes to `main`. The repository needs a
GitHub App (secrets `RELEASE_APP_ID` and `RELEASE_APP_PRIVATE_KEY`) with
contents, issues and pull requests write permissions. The app token is required
so release PRs trigger CI and the release workflow can upload artifacts;
`GITHUB_TOKEN` alone would not.

1. **Release PR** — on every push to `main`, release-please opens or updates a
   `chore(main): release X.Y.Z` pull request from Conventional Commits since the
   last `v*` tag. `feat` → minor, `fix`/`perf`/`revert` → patch, and `!` or
   `BREAKING CHANGE:` → major. `chore`, `docs`, `ci`, `build`, `test` and
   `style` commits do not trigger a release on their own. The PR updates
   `package.json`, `package-lock.json`, `CHANGELOG.md` and
   `.release-please-manifest.json`. The manifest is seeded with `0.0.0`, which
   release-please treats as no prior release, and a `Release-As: 0.1.0` commit
   footer pins the first release to `0.1.0` and includes the existing history.
2. **Merge the release PR** — normal CI and branch protection apply. Merging it
   makes the push-to-`main` run create the `vX.Y.Z` tag (`force-tag-creation`
   ensures a tag exists even for drafts), verify the tag points at that merge
   commit, build the site, upload `travel-otter-<tag>-pages.zip` to the release,
   and publish the GitHub Release. If the release build fails, see
   [Recovering a failed release build](#recovering-a-failed-release-build).
3. **Publish to Pages** — this is a separate manual workflow. Run **Actions →
   Publish to Pages → Run workflow** from `main` with the release tag. It
   downloads the release's Pages zip and deploys it. Releases do not deploy
   automatically.

Manual rollback: run **Actions → Publish to Pages → Run workflow** with a
previous release tag (for example `v0.1.0`). It deploys that release's attached
Pages artifact. **Release Please** itself runs on pushes to `main`; there is no
manual bump workflow.

### Recovering a failed release build

A failed `Release Please` run is not retried. The build steps only run when
release-please creates a release in that run, so a re-run after the draft
already exists does not rebuild its assets or repair the draft. If the first run
failed before release-please created the draft, a re-run can still create it and
build the assets.

If the run fails before the release is published, the draft can be left with
missing or partial assets. Roll forward instead:

1. Delete only the draft GitHub Release: `gh release delete vX.Y.Z --yes`. Do
   not pass `--cleanup-tag`.
2. Fix the problem on `main` with a commit that increments the release-please
   version; a commit that does not bump it will not open the next release PR.
   See
   [release-please: releasable units](https://github.com/googleapis/release-please#release-please-bot-does-not-create-a-release-pr-why).
3. Merge the next release PR when it appears. It bumps to the next version.

The release-please config sets `force-tag-creation`, so the tag exists while the
release is a draft. Keep that tag: release-please uses it to find the previous
release
([how release-please determines the previous release](https://github.com/googleapis/release-please/blob/main/docs/troubleshooting.md#how-does-release-please-determine-the-previous-release)),
so the next release covers only newer commits.

If the build and asset upload succeeded and only the final publish failed, the
assets are already attached. Publish the draft from the Releases page, or run
`gh release edit vX.Y.Z --draft=false`, instead of rolling forward.

### Versioning rules

- **App**: SemVer in `package.json` and `v*` git tags; the running build shows
  its version in the footer. release-please changes the version only through
  release PRs.
- **Static assets / precache**: Vite content hashes and Workbox precache
  revisions change automatically with the build. `cleanupOutdatedCaches: true`
  removes stale precache entries on activation.
- **Runtime caches**: `osm-map-tiles` and `exchange-rates` are deliberately
  unversioned because both are external data with `ExpirationPlugin` limits (30
  days / 7 days). Bump their cache names only if the response shape changes.
- **Local data**: city-scoped `localStorage` keys use
  `travel-otter:v1:<cityId>:*` (favourites, plan, hotel, flights, trip dates);
  shared preferences (currency and install dismissal) stay under
  `travel-otter:v1:*`. Keys are validated/sanitised on read. A breaking schema
  change needs a new namespace.
- **Old clients**: open tabs keep their precached chunks until the user clicks
  **Reload** in the update toast, so a release never breaks a session that is
  already running. A rollback deploys an older tag, which the browser then
  offers as an update in the normal way.

## PWA notes

- The service worker is registered in production builds only (`src/lib/pwa.ts`,
  `virtual:pwa-register`). It uses `registerType: 'prompt'`: a new release
  installs and waits, the app shows a persistent "A new version is available."
  toast with a **Reload** action, and `updateSW(true)` activates the waiting
  worker and reloads when the user confirms. The page also checks for updates
  hourly and whenever the tab becomes visible again.
- App shell, local fonts, icons and screenshots are precached. OpenStreetMap
  tiles are cached at runtime (`CacheFirst`, max 400 tiles, 30 days) as you
  browse. The daily exchange-rate response is cached at runtime (`NetworkFirst`,
  7-day fallback) on top of the rate persisted in `localStorage`.
- The footer install card captures `beforeinstallprompt` and opens the native
  install prompt, or shows an Add to Home Screen hint on iOS. Dismissing it
  persists `travel-otter:v1:install-dismissed`, and standalone launches hide the
  card.
- Offline, the guide, favourites, plan, hotel and previously viewed map area
  remain available. Searching for a new hotel address and loading never-viewed
  map tiles need a connection; the UI explains this instead of failing silently.
- User data lives in `localStorage` under city-scoped
  `travel-otter:v1:<cityId>:*` keys (plus shared preference keys such as
  currency and install dismissal under `travel-otter:v1:*`). Nothing is sent to
  a server. Clearing site data resets the guide.
- The manifest uses `display: standalone`, `start_url`/`scope` set to the deploy
  base, and hash-based routing (`#/<cityId>/<tab>`, e.g. `#/warsaw/explore`,
  `#/warsaw/plan`, plus `#/<cityId>/share/<payload>` for shared trips), so deep
  links and offline reloads work on any static host without rewrite rules.
- Deploy the contents of `dist/` to any HTTPS static host. Set `VITE_BASE_PATH`
  when building for a sub-path (see
  [Deploying to GitHub Pages](#deploying-to-github-pages)); the default `/`
  targets the domain root.

## Content & verification

Prices, opening hours and seasonal notes were checked on **17–18 December 2026**
against official sources. The guide is independent and unsponsored. Always
reconfirm before building a day around a free window, concert season or ticketed
event.

### Recommended two-day plan (reviewed 18 December 2026)

|                                     | Recommended plan                                                                                                                                                             | Why it is shaped this way                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Day 1 — Old Town, properly**      | 09:00 Walkative tour · 12:00 Wegetariański Bar Mleczny · 13:30 Royal Castle · 15:30 POLIN · 18:30 Vistula Boulevards                                                         | One orientation tour, then a strictly vegetarian milk-bar lunch and the two highest-impact sights on the same axis. The lunch stop is in the City Centre (about 15–30 minutes on foot or a short tram/bus ride from the Old Town); POLIN replaces the Museum of Warsaw in the default route as the city’s flagship history museum, while Museum of Warsaw remains an easy free-Thursday swap. Vistula is kept for the evening. |
| **Day 2 — Gardens, skyline & neon** | 09:00 Kanonia · 09:50 Saxon Garden & Tomb of the Unknown Soldier · 11:00 Palace of Culture terrace · 12:20 Blikle · 13:40 Łazienki · 16:10 Fotoplastikon · 17:00 Neon Museum | Removes the Royal Route repeat (already walked on Day 1’s tour) and the optional BUW rooftop detour; adds the central Saxon Axis and the classic Palace of Culture panorama. Blikle, Łazienki, Fotoplastikon and Neon keep the afternoon playful and compact, with 20–50 minute gaps for walking or transit.                                                                                                                   |

The recommended plan is **5 + 7 = 12 stops**, with **4 always-free stops**, **3
free-day picks** (Royal Castle Wed, POLIN Thu, Fotoplastikon Thu) and **3
transit hops**; walking totals about **9.7 km** between nearby stops (about 5.3
km on Day 1 and 4.4 km on Day 2). Because it includes venues closed on Mondays,
Tuesdays and 6 January, check the calendar before following it on those dates
and swap stops where needed. Wilanów Palace, Copernicus Science Centre, the
National Museum, Highline Warsaw, the Warsaw Rising Museum and the Museum of
Warsaw are deliberate shortlist options rather than default stops, so the two
days stay walkable.

### Food & drink curation (reviewed 18 December 2026)

The ten Food & drink entries are curated around strict vegetarian and vegan
kitchens, with two allowed mixed-venue categories:

- **Strict vegetarian or vegan (7):** Manna 2 (fully vegan), Lokal Vegan Bistro
  (fully vegan), Vege Kitchen (fully vegan), Vege Miasto (fully vegan), Veganda
  (fully vegan), RAU & LA Vegan (fully vegan) and Wegetariański Bar Mleczny
  (strictly vegetarian — no meat or fish, with dairy and eggs in some dishes).
- **One non-vegetarian-venue exception:** Blikle pączki, explicitly recommended
  for vegetarians because its pączki are vegetarian/meat-free. It is a
  traditional confectionery, not a veg restaurant.
- **Food market and food hall (2):** Hala Mirowska (mixed market hall with a
  large selection of produce, bread, cheese and snacks) and Nocny Market
  (seasonal mixed street-food market with many vendors, including
  vegetarian/vegan stalls). These are mixed venues rather than strict vegetarian
  kitchens, included because their large selection makes them useful for
  vegetarians and mixed groups.
- **Removed:** Zapiecek (generic pierogi chain serving meat) and Bar Mleczny
  Prasowy (generic milk bar serving breaded pork and other meat dishes). Generic
  restaurants that merely offer vegetarian options were left out.

The three newer restaurants were checked against their published menus and map
listings: Vege Miasto (Aleja Solidarności 60A, lunch sets), Veganda (Plac
Zbawiciela 5, Wolt menu — its opening time is shown as 12:00–21:00 on Wolt but
12:00–22:00 on Google Maps, so the guide flags the discrepancy) and RAU & LA
Vegan (Hoża 58/60, Vietnamese menu, closed Thursdays).

**Considered but not added:**

- **Fryderyk Chopin Museum** — closed for renovation; the official reopening
  date has been pushed to June 2027.
- **St. Anne’s Church bell tower** — viewpoint closed from 7 October 2026 until
  further notice due to renovation.
- Secondary seasonal or family options such as the Multimedia Fountain Park,
  Warsaw Zoo and the Copernicus roof garden (May–October) were left out to keep
  the shortlist focused.

### Featured event — Gurudev’s Masterclass: The Power of Inner Peace

| Detail   | Information                                                                                                                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Date     | Wednesday, 6 January 2027                                                                                                                                                                             |
| Venue    | Sheraton Grand Warsaw, Bolesława Prusa 2, 00-493 Warszawa                                                                                                                                             |
| Schedule | Session 1 with Gurudev 11:00–13:00 · Session 2 with Gurudev 16:00–18:00 · Satsang with Gurudev 19:00–21:00                                                                                            |
| Language | English with live Polish translation                                                                                                                                                                  |
| Tickets  | Early-bird pricing ended 15 December 2026, 23:59 Warsaw time. Current regular prices: Silver €350 · Gold €520 · Platinum €657. One ticket covers the full day, both sessions and the evening Satsang. |
| Source   | [masterclass.artofliving.pl](https://masterclass.artofliving.pl/en) (checked 19 December 2026)                                                                                                        |

The event is listed in the app under **Events** and on the map at the Sheraton
Grand Warsaw. Plan estimates use roughly 1,560–2,920 zł per person for the EUR
ticket tiers.

### Other events, museums and winter places (checked 18 December 2026)

| Place                                                   | Type     | Verified details                                                                                                                                                                                                                                                            | Source                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Museum of Modern Art (MSN)                              | Museum   | “In the Very Bowels of Changes: Surrealism and Antifascism” until 10 Jan 2027. Tue–Thu 11:00–19:00, Fri 11:00–20:00, Sat 11:00–19:00, Sun 11:00–18:00, closed Mon and 1 Jan. Standard 40 zł / reduced 30 zł; after 18:00 25/15 zł. Gallery A on the ground floor is free.   | [artmuseum.pl](https://artmuseum.pl/en/exhibitions/in-the-very-bowels-of-changes-surrealism-and-antifascism)                                                                                                                                                                   |
| Vege Miasto                                             | Food     | 100% plant-based Polish kitchen, Aleja Solidarności 60A. Mon 12:00–18:00, Tue–Sun 12:00–21:00. Lunch set 36 zł with soup or 28 zł without (takeaway +4 zł); mains 38–42 zł; pierogi 35–37 zł. No English page.                                                              | [vegemiasto.pl](https://vegemiasto.pl/)                                                                                                                                                                                                                                        |
| Veganda                                                 | Food     | Vegan comfort food on Plac Zbawiciela 5; dishes roughly 29–48 zł on Wolt (Korean fried cauliflower 32 zł, pho 36 zł, crispy tofu burger 44 zł, poké bowl 48 zł). Opening hours differ between Wolt (12:00–21:00) and Google Maps (12:00–22:00).                             | [Wolt menu (English)](https://wolt.com/en/pol/warsaw/restaurant/veganda)                                                                                                                                                                                                       |
| RAU & LA Vegan                                          | Food     | Vietnamese vegan kitchen at Hoża 58/60; Mon–Wed and Fri–Sun 12:00–22:00, closed Thu. Mains and noodle soups 39–43 zł, starters 17–19 zł; phở chay and bún Huế recommended, ask for “non-spicy, please” if needed.                                                           | [Official Facebook](https://www.facebook.com/profile.php?id=61586007540912)                                                                                                                                                                                                    |
| Warszawska Orkiestra Sentymentalna — New Year’s Concert | Event    | Mon 4 Jan 2027, 19:00, Teatr Muzyczny Roma, Nowogrodzka 49; New Year’s concert with Gabriela Mościcka. Tickets via Eventim.                                                                                                                                                 | [orchestra event page](https://orkiestrasentymentalna.pl/4-stycznia-2027-warszawa-teatr-muzyczny-roma-koncert-noworoczny/) · [Eventim listing](https://www.eventim.pl/en/event/warszawska-orkiestra-sentymentalna-i-gabriela-moscicka-koncert-noworoczny-teatr-roma-22381775/) |
| Męskie Brzmienia                                        | Event    | Tue 5 Jan 2027, 19:00, Teatr Muzyczny Roma, Nowogrodzka 49. New “Mocne Uderzenie” repertoire; doors 18:15, 1 h 40 min with no interval, no age restriction. Tickets via Music Everywhere.                                                                                   | [meskiebrzmienia.pl](https://www.meskiebrzmienia.pl/koncert/warszawa-roma)                                                                                                                                                                                                     |
| Orszak Trzech Króli                                     | Event    | Wed 6 Jan 2027, **12:00** start at the Copernicus Monument (the trip site’s 11:45 was wrong), finale 13:20 at Plac Zamkowy, carols until 20:00. Free outdoor event.                                                                                                         | [orszak.org](https://orszak.org/orszak-2027/orszak-w-warszawie-2027)                                                                                                                                                                                                           |
| MagicznyBotaniczny: Barwy Egzotyki                      | Outdoors | University of Warsaw Botanical Garden, Aleje Ujazdowskie 4. Closed Thursdays; 7 Nov 2026–6 Jan 2027 16:00–21:00, 8 Jan–14 Feb 2027 17:00–20:00. Regular 47 zł / reduced 35 zł, four-person “Bilet 4 strony świata” 140 zł, under-6s free; the 20% presale ended 4 Nov 2026. | [ogrod.uw.edu.pl](https://www.ogrod.uw.edu.pl/magicznybotaniczny-powraca-z-zupelnie-nowa-iluminacja/) · [lumagica.pl tickets](https://lumagica.pl/bilety/)                                                                                                                     |

The ticket pages for the two Roma concerts could not be loaded when checked on
18 December 2026, so the app labels their plan ranges (roughly 120–260 zł per
person) as estimates and links to the official pages so prices can be confirmed
before booking. All other prices and hours above come from the official pages;
coordinates were checked against OpenStreetMap and Google Maps.

### Free days and worthwhile paid sights (checked 18 December 2026)

| Place                          | Free window                                                                             | Current source                                                                              |
| ------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Royal Castle                   | Wednesdays (special route; last entry 16:00; closed 6 Jan)                              | [zamek-krolewski.pl](https://www.zamek-krolewski.pl/en/godziny-otwarcia-i-ceny-biletow)     |
| POLIN Museum                   | Thursdays (core + temporary exhibitions; closed Tue)                                    | [polin.pl](https://polin.pl/en/planning-your-visit/basic-information)                       |
| Wilanów Palace & Gardens       | Thursdays (Palace, gardens and park; closed Tue; Palace closed 21 Dec 2026–31 Jan 2027) | [wilanow-palac.pl](https://www.wilanow-palac.pl/en/opening-hours)                           |
| National Museum in Warsaw      | Tuesdays (permanent galleries; 50% off Fri 17:00–20:00; closed Mon)                     | [mnw.art.pl](https://www.mnw.art.pl/en/visit/)                                              |
| Museum of Warsaw               | Thursdays (permanent exhibition; temporary 1 zł)                                        | [muzeumwarszawy.pl](https://muzeumwarszawy.pl/en/visit/)                                    |
| Fotoplastikon Warszawski       | Thursdays (otherwise 10/6 zł; closed Tue)                                               | [fotoplastikonwarszawski.pl](https://fotoplastikonwarszawski.pl/)                           |
| Łazienki museum buildings      | Fridays (gardens always free; buildings closed 6 Jan)                                   | [lazienki-krolewskie.pl](https://www.lazienki-krolewskie.pl/en/zwiedzanie/godziny-otwarcia) |
| Chopin concerts in Łazienki    | Seasonal, usually Sun 12:00 & 16:00                                                     | [lazienki-krolewskie.pl](https://www.lazienki-krolewskie.pl/en/)                            |
| Walkative Historic Centre tour | Pay what you wish; booking required                                                     | [walkative.eu](https://walkative.eu/warsaw/warsaw-historic-centre/)                         |
| Orange Umbrella Old Town tour  | Pay what you wish; booking required                                                     | [orangeumbrella.pl](https://orangeumbrella.pl/old-town/)                                    |
| Warsaw Rising Museum           | Paid 35/30 zł; closed Tue                                                               | [1944.pl](https://www.1944.pl/en/)                                                          |
| Neon Museum                    | Paid 28/18 zł; in the Palace of Culture                                                 | [neonmuzeum.org](https://www.neonmuzeum.org/english)                                        |
| Palace of Culture terrace      | Paid 30/25 zł; open daily 10:00–20:00                                                   | [pkin.pl](https://www.pkin.pl/en/viewing-terrace/)                                          |
| Highline Warsaw (Varso Tower)  | Paid from 75/45 zł; open daily 10:00–22:00                                              | [highlinewarsaw.com](https://highlinewarsaw.com/en/tickets/)                                |
| Copernicus Science Centre      | Paid 48–50 / 34–36 zł; timed tickets                                                    | [kopernik.org.pl](https://www.kopernik.org.pl/en/visit/opening-hours)                       |

The two paid viewpoints (Palace of Culture terrace and Highline Warsaw) are both
listed because they offer different experiences — the classic 30 zł panorama
versus the newest and highest deck in the EU. Saxon Garden and the Tomb of the
Unknown Soldier are always free and covered by the Go To Warsaw
[Other attractions](https://go2warsaw.pl/en/other-attractions/) listing.

Transit fares, airport routes, Veturilo prices and practical tourist information
come from the official Warsaw tourism site:
[Getting around](https://go2warsaw.pl/en/getting-around-warsaw/),
[Getting to Warsaw](https://go2warsaw.pl/en/getting-to-warsaw/),
[Good to know](https://go2warsaw.pl/en/good-to-know/),
[Veturilo](https://go2warsaw.pl/en/warsaw-public-bike-veturilo/) and
[Tourist information](https://go2warsaw.pl/en/warsaw-tourist-information/).

Food and snack prices for Manna 2, Wegetariański Bar Mleczny, Lokal Vegan
Bistro, Vege Kitchen, Vege Miasto, Veganda, RAU & LA Vegan, Blikle, Hala
Mirowska and Nocny Market are deliberately marked as estimates (`~`) based on
their current menus or typical spend; confirm on the day. Admission prices,
transit fares and free days are from official pages.

## Project structure

```
travel-otter/
├─ e2e/app.spec.ts              # Playwright end-to-end, PWA, responsive & axe tests
├─ public/
│  ├─ favicon.svg, apple-touch-icon.png
│  ├─ icons/                    # 192, 512 and maskable 512 PWA icons
│  └─ screenshots/              # manifest install-prompt screenshots
├─ scripts/
│  ├─ generate-icons.mjs        # SVG → PNG icons (sharp)
│  ├─ generate-airports.mjs     # OurAirports CSV → src/data/airports.ts
│  └─ capture-screenshots.mjs   # Playwright screenshots for the manifest
├─ src/
│  ├─ cities/
│  │  ├─ types.ts               # City contract: places, plan, essentials, copy, map, airports
│  │  ├─ defineCity.ts          # derived lookups + pack validation
│  │  ├─ registry.ts            # city metadata + lazy loaders for the picker
│  │  ├─ CityContext.tsx        # CityProvider / useCity
│  │  └─ warsaw/                # Warsaw pack: places, defaultPlan, essentials, dayMeta,
│  │                            # copy, airports, shareCodes, HeroIllustration
│  ├─ data/
│  │  └─ airports.ts            # generated: 622 European airports (OurAirports, public domain)
│  ├─ lib/
│  │  ├─ dates.ts               # UTC-safe date range, weekday, trip-length & day helpers
│  │  ├─ dateStatus.ts          # weekday/free-day/closed-range/event date advice
│  │  ├─ schedule.ts            # time parsing, conflicts, suggested slots, sanitising
│  │  ├─ flights.ts             # flight types/helpers, validation & localStorage sanitising
│  │  ├─ airportSearch.ts       # lazy chunk: ranked airport autocomplete over the local index
│  │  ├─ itinerary.ts           # cost + walking summaries and hotel distances
│  │  ├─ geo.ts                 # haversine + walking leg logic
│  │  ├─ geocoding.ts           # Nominatim search/reverse (user-triggered)
│  │  ├─ storage.ts             # safe localStorage helpers
│  │  ├─ format.ts              # PLN/duration formatting + Polish-aware search
│  │  ├─ currency.ts            # PLN↔EUR display conversion, stored rate, daily NBP/ECB refresh
│  │  ├─ maps.ts                # platform-aware navigation links (Google Maps / Apple Maps / geo:)
│  │  ├─ categories.ts          # category metadata and colours
│  │  ├─ routing.ts             # #/<cityId>/<tab> and #/<cityId>/share/<payload> parsing
│  │  ├─ share.ts               # compact binary share codec, validation, merge helpers
│  │  └─ pwa.ts                 # service-worker registration
│  ├─ hooks/                    # usePersistentState, useOnlineStatus, useAppRoute
│  ├─ components/               # Header, PlaceCard, HotelCard,
│  │                            # ScheduleDialog, HotelDialog, TripDatesDialog, PlaceDetailDialog,
│  │                            # ShareDialog, FlightDialog, FlightGroup, MapView (Leaflet + clusters),
│  │                            # DayPlanColumn, PlanStatCards, Modal, Toast
│  ├─ pages/                    # Explore, Map, Trip, Plan, SharedTrip, Essentials
│  ├─ App.tsx                   # state, handlers, dialogs and page switching
│  ├─ styles.css                # design tokens + responsive UI
│  └─ main.tsx
├─ vite.config.ts               # React + VitePWA manifest/Workbox configuration
├─ vitest.config.ts
├─ playwright.config.ts
└─ README.md
```

### How the estimates work

- **Costs**: each place has `minCost`/`maxCost` per person. Always-free places
  are `0/0`; free-day places are `0/regular price`; paid places use their listed
  price (or a clearly marked estimate for food and for the two concerts whose
  ticketing pages blocked automated price checks); the two walking tours are
  `0/50` (suggested baseline tip). The masterclass is priced in EUR, so the plan
  uses a rough PLN equivalent range (1,560–2,920 zł) while the badge and price
  note show the EUR tiers. The plan shows a range so free-day picks are not
  silently treated as free on the wrong day.
- **Currency**: `minCost`/`maxCost` (and every złoty amount in badges, price
  notes and the fare table) are stored once in PLN. EUR mode divides those
  amounts by the single stored rate at display time (`src/lib/currency.ts`) — no
  EUR amounts are duplicated in the data. The masterclass's native € tiers are
  left as written in both modes.
- **Walking**: straight-line haversine distance × 1.3 route factor at 4.8 km/h.
  Legs up to 2 km straight-line count as walking; longer legs are treated as
  transit hops and excluded from the walking total. If a hotel is pinned, nearby
  hotel↔first/last-stop legs are included. Park wandering and transit time are
  not included.
- **Clashes**: stops are checked for time-window overlap on the same day. A
  candidate touching the exact end/start of another stop is not a clash.
  Overlaps are allowed with a warning and are flagged on the plan.

## Data model & editing places

Each city is a self-contained pack under `src/cities/<cityId>/` implementing the
`City` contract (`src/cities/types.ts`). The Warsaw pack lives in
`src/cities/warsaw/`; its content is in `places.ts`, `defaultPlan.ts`,
`essentials.ts`, `dayMeta.ts`, `copy.ts` and `airports.ts`, assembled in
`index.ts`. To add or change a place, update the `Place` fields (see
`src/types.ts`): `id`, `name`, `category`, `area`, `costKind`, `costLabel`,
price fields, `minCost`/`maxCost`, `durationMin`, copy, `address`, `hours`,
`freeDay`,
`eventDate`/`eventIsoDate`/`eventSchedule`/`eventNote`/`suggestedTime` for
events, optional `closedWeekdays`/`closedNote`/`freeWeekdays`/`closedRanges` for
date-aware warnings, `lat`/`lng`, `tags` and optional `website`. Each place also
needs a stable one-byte code in the city pack’s `shareCodes` map (never reuse or
renumber a retired code) so old shared links keep working. The Explore counts,
filters, map pins, plan summaries and tests read from that list. Detail views
build their navigation link for the current platform in `src/lib/maps.ts`
(Google Maps on desktop, Apple Maps on iOS, `geo:` on Android).

To add another city, create `src/cities/<cityId>/index.ts` exporting a pack
built with `defineCity(...)`, then add its metadata and lazy `load` function to
`CITY_REGISTRY` in `src/cities/registry.ts`. The registry metadata powers the
header picker, which appears once more than one city is registered; the pack is
loaded on selection in its own chunk. State is keyed by city id automatically
(`src/lib/storage.ts`), and routes use `#/<cityId>/<tab>`. On very narrow
screens (≤359 px) the header hides the city picker to leave room for the 44 px
currency controls and offline status chip; switching cities at that width
requires navigating directly to a `#/<cityId>/...` route.
`src/cities/cities.test.ts` validates every registered pack (unique place ids,
schedule references, coordinates inside map bounds and non-empty essentials).

Stored favourites, plan entries and the hotel are sanitised on read
(`sanitizeFavourites`, `sanitizeSchedule`, `sanitizeHotel`), so stale or
hand-edited localStorage cannot crash the app.

## Flight search APIs

There is no dependable, fully open (keyless) flight-search API that a static PWA
can call directly from the browser. The practical options as of December 2026
are credential-based and/or need a server-side proxy:

- **Amadeus Self-Service (Flight Offers Search)** — OAuth client ID + secret. A
  free test environment offers a monthly request quota with limited/cached data;
  production gives real-time data with a free quota and pay-as-you-go beyond it.
  Secrets belong on a server, not in front-end code.
- **Duffel Flights** — test and live access tokens; supports offer search and
  booking. Tokens are server-side credentials.
- **AviationStack / AeroDataBox** — API key; flight status and timetable data
  rather than fare search (AviationStack supports HTTPS on all plans).
- **OpenSky Network** — open air-traffic data, not itinerary/fare search.

Because of that, Travel Otter keeps flights **manual**: no API key is required,
entries work offline, and there are no CORS or exposed-secret issues. The
From/To field does include local **airport autocomplete** from a bundled index
of 622 scheduled-service European airports (IATA code, name, city, country)
generated from the public-domain [OurAirports](https://ourairports.com/data/)
dataset by `scripts/generate-airports.mjs`; no network request is made while
typing. For live fare search later, add a small serverless proxy (Cloudflare
Worker, Netlify/Vercel function, or similar) holding an Amadeus or Duffel key,
and call it from the Trip tab.

## Currency conversion

Yes — there are keyless, CORS-enabled APIs a static PWA can call directly,
refreshing daily:

- **[National Bank of Poland (NBP)](https://api.nbp.pl/api/exchangerates/rates/A/EUR/today/)**
  — primary source. Table A EUR mid rate as JSON (`rates[0].mid`,
  `effectiveDate`), published each business day; no API key,
  `Access-Control-Allow-Origin: *` (verified Dec 2026).
- **[Frankfurter](https://www.frankfurter.dev/)** — fallback. ECB reference
  rates with CORS enabled and no key (the ECB's own XML feed sends no CORS
  header, so a browser cannot call it directly).

The app stores only `{ plnPerEur, date, source, fetchedAt }` in `localStorage`
(`travel-otter:v1:exchange-rate`) plus the display preference
(`travel-otter:v1:currency`). When EUR display is selected and the stored rate
was fetched on an earlier calendar day, it refetches once; on failure it
silently keeps the last rate, so EUR prices still work offline. A bundled
fallback rate (NBP, 18 Dec 2026) covers a first visit that starts offline.
Publishers only update on business days, so a Friday rate correctly serves the
weekend.

## Shareable trip links

Plans can be shared without a backend:

- The link shape is `#/<cityId>/share/<payload>`. The payload is base64url (no
  padding) and stays in the URL fragment, so browsers never send it to the
  static host.
- `src/lib/share.ts` encodes a versioned binary body: one-byte place codes,
  packed day + start time per stop, trip start day + length, fixed-point hotel
  coordinates with length-prefixed UTF-8 strings, and flights referencing the
  city’s airport list by index. It uses native `CompressionStream` /
  `DecompressionStream` (`deflate-raw`) only when that makes the payload
  smaller; no dependency is added.
- Decoding treats the payload as untrusted: strict encoded/decoded size caps,
  schema version check, truncated/unknown-field rejection, UTF-8 validation and
  the existing schedule/flight/hotel sanitisers. Unknown or retired place codes
  are skipped with a notice; entry and flight IDs are regenerated.
- Opening a share link always renders a read-only `SharedTripPage` first. Local
  data changes only after **Import to my trip**. With an empty local trip the
  plan imports directly with an Undo toast; with existing local data a summary
  dialog offers **Add missing stops** (keeps existing stops/dates/hotel, appends
  non-duplicate flights) or **Replace my trip** (replaces plan and dates, and
  replaces hotel/flights only when those sections were included); both actions
  keep an Undo action in the toast.
- Links are self-contained and not encrypted: anyone holding a link can decode
  the plan and any included hotel/flight details. Favourites, currency and other
  preferences are never included.

## Privacy & third parties

- **OpenStreetMap tiles** (`tile.openstreetmap.org`) render the map. Attribution
  is always visible in the map corner.
- **Nominatim** (`nominatim.openstreetmap.org`) is called only when the user
  submits a hotel search, taps “Use my location” or drops a pin for reverse
  geocoding — never for autocomplete. Results are requested inside a Warsaw
  bounding box.
- **NBP / Frankfurter exchange rate** (`api.nbp.pl`, `api.frankfurter.dev`) is
  called at most once per calendar day, and only when euro display is selected
  and the stored rate is stale. The request carries no personal data; the rate
  and its source/date are shown in the plan summary and the header toggle's
  tooltip.
- Your hotel label, favourites and plan are stored only on your device in this
  browser. Shared links carry only what the sharer chooses to include, inside
  the URL fragment; they are not uploaded or encrypted.
- When adding a new place, check that coordinates are accurate: the map is ©
  OpenStreetMap contributors (ODbL).

## Troubleshooting

- Data is local to one browser/device (no account or sync).
- One schedule entry per place. Trip dates are optional: without them the plan
  falls back to two numbered days; with them, stops are scheduled by calendar
  date and get weekday closure/free-day and fixed-event warnings. The structured
  date rules cover weekday closures, key seasonal ranges and listed events;
  always reconfirm holiday exceptions and seasonal hours in the prose.
- Map tiles and live geocoding need a connection the first time; offline caching
  covers previously viewed map tiles.
- The default preview screenshots in `public/screenshots/` are generated locally
  and should be refreshed with `npm run screenshots` if the landing design
  changes.
- `npm audit` reports 0 vulnerabilities, including the dev-only build-time
  dependency chain that does not ship in `dist/`.
