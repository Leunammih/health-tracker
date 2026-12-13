# STATUS

Quick-start context for a fresh session. Full roadmap: `docs/PLAN.md`. Change log: `docs/DEVLOG.md`.

_Last updated: 2026-12-13 (G-18 / hTA 17: requests wait in a private GitHub repo; cloud task created, 13:00 + 19:00; needs his key on the phone (reqkey1) and a first test run (pickrun1))_

## What this is
Private iPhone-first PWA (Vite + React + TS + Tailwind), no backend. Local SQLite (sql.js)
in IndexedDB, Claude API called from the browser, **Dropbox** sync (OAuth PKCE).
Live: https://leunammih.github.io/health-tracker/ — pushing to `main` auto-deploys.

## Open health questions
Every tracking field has to serve one of these (project rule, `CLAUDE.md`).
- **Delayed soreness / PEM timing after exertion** — how long after a hard day do
  soreness, stiffness, fatigue and illness show up, and what makes them worse?
  (activities, symptom tracks, infections, next-day soreness check-ins)
- **Work load and growth practices vs. how he feels** (added 2026-12-04, G-16) — do
  long working days (facilitation, coaching, bodywork) pull energy and mood down,
  push stress, soreness and PEM up over the following 1-3 days, and do growth
  practices (facilitation skills, reflection, breath, meditation, physical health)
  buffer that? Fed by the evening check-in (`growth_checkins`): hours worked +
  practices done per day, read against Energy & mood, Stress load and the symptom
  charts in Insights.

## Master session
Since 2026-10-31 the project has one long-lived hub: **📱👑 hTA MASTER — Health Tracker**
(Code tab, in its own sidebar section **📱👑 Health Tracker (hTA)**). Every new ask for the
app starts there.

- **`git pull` first, every time.** G-10 to G-15 (2026-10-14 → 10-30) were built and
  pushed from outside the local checkout, which sat seven commits behind until
  2026-10-31. GitHub `main` is the truth, not the local folder.
- **Small fixes and the next feature iteration run in the master itself**, using the loop
  under "How these sessions run" (build → verify → push → phone checklist → wait).
- **Big, separable pieces** (a new phase, a research spike, a data-cleanup job) get their
  own side session started *from* the master (`start_session`), titled
  `📱 hTA <n> <topic>` (next free number: **18**). Only sessions started this way nest
  under the master in the sidebar; the app can't re-parent an existing session. When
  it reports back, the master checks the diff and the deploy, then updates this file
  and the open markers.
- **One writer on `main` at a time.** A side session that writes code runs in its own
  worktree, or waits until the master's current iteration is pushed.
- **Every master turn that changes something ends** with this file updated, committed and
  pushed — so a fresh session (or a cleared master) can pick up from here alone.
- All 19 older hTA sessions (hTA 1 → 13, 2026-07-11 → 08-21) are archived as of
  2026-12-03; their results are recorded below. Archived sessions can't be filed into a
  sidebar section, so they stay under *APPS & Addons* in the Archived list. G-10 to G-15
  left no local session (they were built in the cloud).

## Done ✅
- **Phase A** — storage-location panel, Log Q&A improvements, meal inline editing, delayed soreness.
- **Dropbox sync** — replaced Nextcloud. Code complete + verified with a mocked API.
- **Phase B** — B1 generic `tracks` table + weight + Insights charts; B2 next-day soreness
  check-ins; B3 tap-to-view/edit a saved entry.
- **Phase C1** — bulk/range track entry by dictation (`recurrence`/`dates[]` on a track item,
  expanded by `expandDateRange`/`weekdayNums`).
- **Phase C2** — Insights meditation/movement/pain multi-line charts with tap-to-detail;
  `tracks` gained a `time` column (schema **v4**).
- **Meals: dictated entries + edit** — "Dictate a meal" alongside photos; `meals` gained
  `source`/`notes` columns (schema **v5**); Edit button on saved meals.
- **Phase D (D1–D4) — Insights/Logs/Meals overhaul**, all verified in-browser:
  - **D1 foundation** — `src/lib/metrics.ts` is the single source of truth for track
    colour/label/axis-polarity/slider-scale; `dateSpine()` for a shared X axis; `release`
    added as a track category; quick-log query primitives (`upsertTrackValue`,
    `trackValueOn`, `lastTrackValueOnOrBefore`, `allTrackNames`, `loggedDates`).
  - **D2 Insights** — rounded-plateau movement/exercise chart (hand-rolled SVG, one
    colour per activity, continuous 0-baseline); tap-any-item `QuickLogSheet` (day
    strip + slider + apply-to-last-N-days); illness chart (infection severity carried
    forward until logged gone, + gut pain + Bristol stool); every "low is good" metric
    (pain, stress, illness, release) on a reversed axis; every chart on one shared
    `dateSpine`.
  - **D3 Logs** — swipeable `DayStrip` for the entry date; "this covers more than one
    day" toggle (`multiDay` → `extractDiary`/prompt splits into per-day records instead
    of defaulting to one date); `QuickEntryPanel` — last 7 days' tracked items grouped
    by category, each a slider defaulting to the last saved value, debounced writes.
  - **D4 Meals** — "this is more than one meal" toggle; new `record_meals` tool +
    `analyseMealsText` splits a dictation on breakfast/lunch/dinner/snack (and day
    words) into several meals, each independently dated/timed; editable review list,
    save-all.
  - No schema migration in the D-phase itself. Recharts note: its line-draw animation
    stalls at frame 1 under React 18 StrictMode — `isAnimationActive={false}` is
    required on every `Line`/`Bar`.
- **Quick entry rework (2026-07-21)** — fixed sliders resetting each other (a panel-wide
  refresh counter reset every row on any save; plus count-based ordering reshuffled rows).
  Draft state now lives in the panel, ordering is deterministic. Auto-save replaced by a
  per-row **Save** button plus **Save N changed**. Each entry can carry a **note**
  (also on the Insights tap-to-log sheet). **Energy and mood** are now quick entries —
  they live on the `wellbeing` table, reached via a `store` discriminator on `TrackDef`.
  Schema **v6** (`wellbeing.energy_notes`, `mood_notes`).

- **UI redesign (2026-07-25)** — MindBodyWorkFlow design system (Claude Design project
  `c7aa4381-…`) ported end to end, 13 commits (`e8d4bf4`..`b18450e`). Ink-teal/ember
  tokens as CSS custom properties in `src/index.css`, self-hosted Cormorant Garamond +
  Jost (`@fontsource`, no CDN). New `src/lib/palette.ts`: deterministic group-hue oklch
  colour rule (movement/practice/wellbeing/symptom/illness arcs), replacing every
  hand-authored hex in `metrics.ts` — also retired two forbidden brand hues and a
  colour collision. Added a real **light/parchment toggle** (`src/lib/theme.ts` +
  Settings, not originally in scope but requested) — every tab verified in both
  themes. `PlateauChart` gained a no-data-vs-zero dashed ring (BASELINE bug #3).
  4-line meal titles now wrap instead of truncating. Fixed the amber banner's
  scroll-overlap bug (BASELINE bug). Along the way, fixed two Tailwind
  colour-opacity/CSS-var bugs (legacy `rgba()` with space-separated vars; `@apply`-only
  opacity classes never generating) that would have silently broken translucent
  ember/ink tints app-wide. Full BASELINE.md checklist re-verified against seeded data
  in both themes before pushing.

- **Phase D gap-closing (2026-07-27)** — user dropped a large Phase D backlog plus a
  "verify these are implemented" list; three parallel Explore agents + direct file reads
  confirmed most of it already existed (multi-day toggle, Release category, plateau
  charts, tap-to-log sheet, good-at-top axes, shared date spine, infection carry-forward).
  Closed the real gaps found, verified each in-browser against seeded data:
  - **Meals** — Duplicate button (`duplicateMeal()` mirrors `startEditMeal()` but leaves
    `editingId` unset so `save()` inserts a new row); `meal_type` field end-to-end
    (schema **v7**: `meals.meal_type`, `MEAL_TOOL`/`MULTI_MEAL_TOOL` infer it, chip-row UI);
    meal time now shown in the recent list and editable on single-meal review; the
    re-estimate button now also fires on direct ingredient edits (`ingredientsDirty` flag),
    not just on extra-items/answer text.
  - **Logs** — new **Quick log** section in `QuickEntryPanel` (one-tap +5min per movement/
    practice item, writes straight to the DB via `upsertTrackValue`), separate from the
    existing "Add" slider-reveal row.
  - **Insights** — `infection` and `stool` (key reuses the existing palette colour) are now
    real `TrackDef`s, tap-loggable like every other metric via the existing `QuickLogSheet`;
    merged into the Illness & gut chart's carry-forward logic and excluded from the Pain
    chart so they don't render twice; the generic per-track fallback `TrackCard` now plots
    against the shared `spine` instead of only its own logged days.
  - Full details/rationale in the session's plan file if resuming this thread.

- **Phase D-2 (2026-07-28/29)** — the rest of the Phase D backlog plus a 10th item found
  by testing on a phone. Shipped as four separately-pushed phases, each verified
  in-browser in both themes against the existing populated DB before pushing.
  - **P1 foundation** — new `src/lib/metricStore.ts`: a single `{read, readLast, write,
    datesWithValue}` dispatch table over tracks/wellbeing/day_context, replacing five
    separate store branches that used to be split across `QuickEntryPanel` and
    `QuickLogSheet`. **Stress** is now a first-class quick-loggable metric
    (`day_context.stress_load` + its own `stress_notes` column, schema **v8**). Every
    Insights chart legend (Energy & mood, Illness & gut, Movement, Practice — Pain
    already worked) is now tap-to-log; "Gut pain" routes to the existing "stomach pain"
    metric. Added 3d/7d range chips. Fixed two real pre-existing bugs found along the
    way: `saveDiaryExtraction`'s `day_context` write was a destructive delete+insert
    that could wipe an earlier entry's stress/tasks/travel on a second diary save for
    the same date, and its `tracks` write was a bare INSERT that could leave duplicate
    rows for one (date, name) instead of replacing.
  - **P2 segments/sleep/events** — new **additive** `segment_values` table
    (date/segment/metric/value/notes, unique-indexed) for morning/afternoon/evening
    sub-day entries: writing a segment recomputes that day's rollup through the
    *existing* upserts, so every chart and read path stays untouched. Rollup rule
    (`rollupFor` in `metrics.ts`): minutes sum, 0-10/percent average, everything else
    (weight, Bristol stool) takes the last reading — averaging Bristol would silently
    read as "normal," which is wrong. `LogTab` gained a Morning/Afternoon/Evening/Whole
    day selector. **Sleep**: `wellbeing.sleep_start/sleep_end/sleep_quality`, duration
    computed (not stored) via `sleepDurationMin()` in `lib/dates.ts` (handles crossing
    midnight), new `SleepCard` + an Insights chart. **Single events**: new `events`
    table for one-off markers ("started magnesium"), `EventsCard` in Log, rendered as
    dashed `ReferenceLine`s on three Insights charts. Schema **v9**.
  - **P3 Home + Insights polish** — new Home tab (landing by default; `App.tsx`'s `Tab`
    union, 6-up nav) with a theme-aware MBWF emblem, the coaching hero image, and a
    yesterday-summary card built entirely from existing queries. Brand assets sourced
    from the MindBodyWorkFlow website repo, downscaled/recompressed via `sips` (512²
    PNG emblems → 256px, 3168×1344 JPEG heroes → 1200px) to ~50-125KB each before
    adding to the PWA's offline precache; `vite.config.ts`'s workbox `globPatterns`
    gained `jpg`. Insights got a faint tinted background image (a same-colour wash
    over the image, not plain opacity, so it reads as texture and never competes with
    the fully-opaque chart cards on top of it) and its "Tap to log" grid — previously
    the whole first screen — is now collapsed by default. Charts grouped under section
    labels (Wellbeing & sleep → Illness & gut → Movement & practice → Pain →
    Nutrition → Other).
  - **P4 Meals macro/food-group bars** — new `src/lib/foodGroups.ts`:
    `classifyMeal()` derives a vegan/dairy&eggs/meat(beef/chicken/fish/other) split
    from an ingredient list by keyword, equal-weighted per ingredient — the fallback
    for meals saved before this existed. New meals get a real per-meal estimate from
    Claude instead (`MEAL_TOOL`/`MULTI_MEAL_TOOL` both gained `food_groups`, schema
    **v10**: `meals.food_groups`, nullable JSON). Two 100%-stacked bars per day in
    Insights, side by side on the shared spine: macros by calorie share (4/4/9 kcal
    per g, independent of the meal's own `calories` field so it's exactly 100% by
    construction) and food-group source weighted by each meal's calories, meat
    sub-coloured by animal. A day with meals but nothing classifiable gets a flat grey
    "unclassified" segment instead of vanishing.
  - `design/BASELINE.md`'s regression checklist re-verified — nothing on it broke; the
    6-tab nav and 5 range chips are this round's intentional additions, not drift.

- **Phase C-2 — calorie/protein goals (2026-07-29)** — daily nutrition goals, stored in
  the DB's existing `meta` table (no schema change, still **v10**) rather than
  localStorage: a health goal belongs to the synced data, not to one device. New
  `getMeta`/`setMeta` in `src/db/queries.ts` and `src/lib/goals.ts`
  (`loadGoals`/`saveGoals`/`totalsFor`; a value that's unparseable or ≤ 0 reads as
  "not set", so a stray write can't render a goal of 0). Both goals are independent —
  set one, both or neither, and every display drops the row it has no goal for.
  - **Settings** — "Daily nutrition goals" card with its own Save button, deliberately
    *below* the existing "Save settings" button since that one only writes localStorage.
  - **Meals** — `src/components/GoalProgress.tsx`: today's totals vs. goal as two
    labelled bars, read from `mealsSince(today)` (not the 10-row `recentMeals` list) on
    the same deps, so saving/editing/deleting a meal moves them immediately. Over-goal
    fills the bar in `--accent-deep` and says "N over" — deliberately *not* an amber
    warning colour, since exceeding a protein goal is good and exceeding calories
    usually isn't, and one colour can't mean both. With no goals set but meals logged,
    a one-line plain-text total points at Settings instead.
  - **Insights** — dashed `ReferenceLine` at the calorie goal on the Daily calories
    chart (`ifOverflow="extendDomain"`, so a goal above the tallest bar still shows),
    plus a caption naming the goal and counting days at or under it. The count runs over
    days that *have* meals logged, not the whole spine — an unlogged day is missing data,
    not a zero-calorie day. Recharts' own text label was dropped: at phone width it
    lands on top of the bars, so the caption carries it. The protein average tile gained
    an "of 120g" line.
  - `meta` was **not** in `schema.ts`'s `TABLES` (contrary to the previous session's note
    here) — added, so goals now appear in the JSON/CSV exports too. The `.db` export and
    Dropbox sync copy the whole file and always carried it; only those two generic
    per-table dumps were missing it. `TABLES` has no other consumer and `TableName` has
    none at all.
  - Verified in-browser in both themes against seeded data: set/clear/reload round-trip
    through `meta`, under-goal, over-goal, zero-meals, and calories-cleared-protein-kept.

- **Phase C-3 — supplements, + two fixes from phone testing (2026-07-29)** — schema **v11**.
  - **Fixes first.** (1) The Macros & food-groups tooltip rendered raw floats
    (`meat_beef : 14.017437961099933`) for all eleven series including the zeros, which
    on a phone covered the whole chart. Replaced with a custom `MealBarsTooltip`:
    one decimal, real labels, zero slices dropped, split under MACROS / FOOD GROUPS
    headings. Every other chart's `<Tooltip>` gained a `roundTip` formatter, since
    segment rollups (a day logged morning *and* evening averages the two) can produce
    the same long floats. (2) **Sleep picker** — `step={300}` for 5-minute increments,
    and an empty field prefilled to 23:00 (bedtime) / 09:00 (wake) **on focus**.
    Didn't survive real-device testing — see the correction below.
  - **Supplements** — new `supplements` table rather than reusing `events`: an
    `events` row is a one-off point-in-time marker with no lifecycle, and a regimen
    needs a start, an optional end, and a recurring check-in. Columns: `name`,
    `composition`, `photo_path`, `start_date`, `end_date` (null = still taking),
    `checkin_days`, `last_checkin`, `notes`. The two coexist — a supplement does *not*
    auto-create an event, so if you want the Insights reference line, add the event
    separately in the card above it.
  - **Check-in queue** reuses the B2 pattern exactly: `pendingSupplementCheckins()` is
    a query, not a stored due-date (`date(COALESCE(last_checkin, start_date), '+N days')
    <= today`), so editing `checkin_days` takes effect immediately;
    `recordSupplementCheckin` appends a dated note the way `recordCheckin` does, and
    "Nothing to add" just stamps `last_checkin` to requeue it a full interval later.
  - **UI** — `SupplementsCard` at the bottom of the Log tab (next to `EventsCard`, the
    same family of "things that started and stopped"), plus a due-check-in prompt at
    the top styled like the existing recovery check-in. The label photo is stored, not
    read: no Claude call — the composition field is typed. Wiring a vision call to read
    a supplement label is the obvious follow-up if typing it proves annoying.
  - `supplements` added to `TABLES` (exports), `counts()` (Settings → Data) and
    devtools' `wipe()`. No `runMigrations` entry needed: it's a new table, so
    `CREATE TABLE IF NOT EXISTS` in `SCHEMA_SQL` covers both fresh and existing DBs —
    only *columns added to an existing table* need an ALTER.

- **Phase C-3 fixes round (2026-07-30)** — three things found on a real phone within
  the C-3 build, all fixed same-day, no schema change (still v11).
  - **Sleep picker didn't work at all on-device**, despite passing in-browser
    verification via a genuine dispatched `focus` event. Root cause: iOS Safari
    snapshots a native time-wheel's opening position from the input's *value at the
    instant the tap gesture begins* — before any JS focus handler gets a chance to
    run, no matter how synchronous. There is no reliable way to inject a default in
    response to the tap itself. **Fix:** default the field's value at load time
    instead (`useEffect` on date change, when no row is saved), not on focus. The
    onFocus/prefill helper was removed entirely. Nothing is written to the DB until
    "Save sleep" is tapped either way, so this carries no more accidental-write risk
    than the rest of the app's explicit-save pattern.
  - **Macro/food-group chart's "100%" Y-axis label read as garbled digits**
    ("0.0001%") once a tooltip was open near it. Likely cause: this was the only
    chart using Recharts' `unit="%"` prop (appends the suffix internally) combined
    with an aggressive `margin.left: -20` tuned for the shorter 3-char labels
    elsewhere ("50%", "75%") — the one 4-char label ("100%") clipped/overlapped
    under the default (opaque) hover-cursor highlight. **Fix:** `margin.left: -8`
    for this chart only, `tickFormatter={(v) => `${v}%`}` instead of the `unit`
    prop, and an explicit low-opacity `cursor` fill on the `Tooltip` instead of
    Recharts' default. (The garbled text could not have come from the custom
    tooltip's own number formatting — `toFixed(1)` mathematically cannot produce a
    4-decimal string like "0.0001%" — which is what pointed at axis/cursor
    rendering rather than the data.)
  - **New supplement "disappeared" after Add.** It was rendering correctly — just
    *above* the Add form, off-screen above where the user's eyes/thumb already were.
    **Fix:** moved the active list to render directly *below* the form (matching
    `EventsCard`'s own layout, which already gets this right), added a 2-second
    "Added ✓" flash on the button, and a matching brief tint on the new row.

- **Phase E — eating-pattern quick-adds (2026-07-31)** — the last planned phase. No
  schema change (still v11); pure client-side frequency analysis over the existing
  `meals` table, as scoped.
  - **`src/lib/mealPatterns.ts`** — `mealTypeForHour(hour)` maps a clock hour to one
    of the four existing `meal_type` values (breakfast/lunch/dinner/snack); there's no
    fifth "late night" bucket so 22:00–03:59 folds into `snack` along with the
    mid-afternoon gap. `suggestQuickAdds(meals, now?)` groups meals from a 60-day
    lookback by (current time bucket, lowercased name), keeps the most recent
    occurrence as the re-add template, and surfaces up to 3 with ≥2 occurrences —
    sorted by frequency then recency. A meal's bucket is its own `meal_type` when set,
    else derived from `time`; one with neither is excluded from suggestions entirely
    (it still shows fine in Recent meals, just can't be time-bucketed). A dish already
    logged **today** in the same bucket is excluded too — re-suggesting something you
    logged five minutes ago is noise, and "Recent meals → Duplicate" already covers a
    genuine second helping.
  - **`src/components/QuickAddMeals.tsx`** — "Quick add" card, renders nothing when
    there are no suggestions (same pattern as "Recent meals" only appearing once
    there's something to show). Tapping a suggestion calls `saveMeal` directly with
    today's date and the current time — no review screen — then flashes "Added ✓"
    for 1.5s before recomputing (recomputing immediately would swap the row out from
    under the confirmation before it's ever seen, since the just-added dish now fails
    the "not already logged today" filter).
  - **`src/lib/meals.ts`** (new) — `mealToAnalysis()`/`parseIngredients()`/
    `parseFoodGroups()` pulled out of `NutritionTab.tsx`, which had three
    near-identical copies of this Meal→MealAnalysis mapping (edit, duplicate, and now
    quick-add) by the time this landed. `startEditMeal`/`duplicateMeal` now call the
    shared helper; behaviour unchanged, verified via the Duplicate button after the
    refactor.
  - Placed between the goal-progress card and the photo/dictation capture card on the
    Meals tab, so it's the first thing you can act on without typing anything.
  - Verified in-browser in both themes: seeded a 3× "Greek yogurt with almonds" snack
    pattern, confirmed the suggestion appears, tapping it saves instantly with today's
    date/current time/carried-over macros and meal_type, the card then disappears
    (already-logged-today), and today's totals update immediately.

## Done ✅ (cont.)

- **Phase F-1 — multi-day meal dictation + photo/text date-time accuracy fixes**
  (2026-08-05, part of the larger "easier meal & ingredient entry" plan — full plan at
  `~/.claude/plans/lets-add-some-adaptations-clever-blum.md`, iterations 2–4 still to
  come):
  - The Meals-tab dictation card's "this is more than one meal" checkbox is now three
    chips: **One meal / Several meals / Several days**. The first two behave exactly
    as before; "Several days" passes a new `multiDay` flag into `analyseMealsText` →
    `multiMealSystemPrompt`, which gained an `IMPORTANT — MULTI-DAY` block (modelled on
    the one `diarySystemPrompt` already had) telling Claude not to collapse everything
    onto the reference date — give every meal its own date, resolve "yesterday"/"on
    Saturday" against the reference date, and treat a run of meals with no day word as
    staying on the same day as the meal before it. `max_tokens` bumps to 4096 for
    multi-day (same reasoning as the existing diary multi-day bump).
  - The multi-meal review list (`multiReview` phase) now groups rows under a date
    header when more than one date is present, and flags any date that doesn't match
    the one you picked ("not Aug 5"). Editing a row's own date still moves it between
    groups on the next render — grouping is computed from the flat array, not a
    separate data structure, so nothing about save/remove changed.
  - Real bug fix: `mealSystemPrompt()` told Claude to infer `meal_type` from "the
    current time of day" without ever telling it what day or time it was — the model
    had no clock. It now takes `(entryDate, nowTime)` and states both explicitly. The
    photo capture path (`onPick`) also silently dropped the chosen date before —  it's
    now passed through, along with the current time whenever you're logging for today
    (not passed at all when backfilling a past day, since "right now" isn't a
    meaningful clock signal for a meal from another day).
  - The review-form date field was the one of three Meals date inputs missing
    `max={today}` — added, matching the other two.
  - Verified in-browser in both themes and at mobile width: all three dictation-mode
    chips switch correctly with the right label/placeholder/helper text for each
    ("Most recent day described" for multi-day, "all on {date}" helper for
    multi-meal); `npx tsc -b --noEmit && npm run build` clean. Not exercised against a
    live Claude call in this session (no API key in the dev sandbox) — the actual
    multi-day split quality needs checking against a real dictation on your phone.
  - **Phone-verified 2026-08-05:** all three chips, both looks, multi-day grouping,
    and the photo path all confirmed working. One real issue was flagged and put on
    the backlog rather than fixed blind — see "Not started" below: a noticeable
    accuracy discrepancy between the dictation path and the photo path (Immanuel's
    words: "a big discrepancy between dictation and photo analysis"). Not yet
    characterised — no side-by-side example captured yet, needs one before it can be
    diagnosed (same meal, once dictated and once photographed, compared).

- **Phase F-2 — ingredient database + tap-to-build meal builder** (2026-08-05, the
  big one in the "easier meal & ingredient entry" plan). Full design at
  `~/.claude/plans/lets-add-some-adaptations-clever-blum.md` under "Iteration 2";
  summary of what actually landed:
  - **Schema (v11 → v12):** two new tables, `foods` (canonical ingredient —
    per-100g macros, default serving, `food_groups`, `brand`/`barcode` columns
    already there for the later barcode phase, provenance `source`, and frozen
    `seed_count`/`seed_slots`/`seed_last_used` from the backfill) and `meal_items`
    (one row per ingredient in a built meal, snapshotting name/unit/prep/macros so
    editing a food's numbers later never rewrites what a past day says was eaten).
    `foods.name_key` deliberately has **no unique index** — `SCHEMA_SQL` replays
    against bytes pulled from Dropbox in `replaceDb()`, and a unique constraint
    that throws there would make one duplicate row permanently block sync in one
    direction. Uniqueness is enforced in code instead, at `findFoodByKey()`.
  - **`src/lib/mealBuild.ts`** (new, pure) — `BuildItem`, `gramsOf`/`itemMacros`/
    `buildTotals` (kcal rounds to an integer, macros to 1dp, summed from the
    already-rounded per-item values so the total always matches the rows under
    it), `buildFoodGroups` (mass-weighted — strictly better than the existing
    `classifyMeal()`'s equal-weight-by-ingredient-count fallback, and lands in the
    same `meals.food_groups` column so Insights needed no changes), `buildToAnalysis`
    (the bridge to the existing `MealAnalysis` shape — ingredient `name` stays bare
    so `classifyIngredient`'s regexes keep matching; amount+prep go in `quantity`).
  - **`src/db/queries.ts`** — `saveMeal`/`updateMeal` split into non-persisting
    `insertMealRow`/`updateMealRow` + a `persist()` call, so `saveBuiltMeal`/
    `updateBuiltMeal` can write `meals` + `meal_items` under ONE `persist()` (which
    exports the whole DB — a per-tap write would be far too expensive on a phone).
    `deleteMeal` and `updateMeal` now cascade to `meal_items` (sql.js runs with
    foreign keys off). New: `findFoodByKey`/`upsertFood`/`allFoods`/`foodsByIds`/
    `mergeFoods`/`foodUsageForSlot` (a LEFT JOIN with the slot filter in the ON
    clause, not WHERE — filtering in WHERE would silently become an INNER JOIN and
    drop every backfilled, zero-live-use food from the ranking).
    **Regression-verified live** (real API key, not just seeded data): dictation
    save, multi-meal save, edit, duplicate, and the delete cascade (via direct SQL)
    all still work correctly after the extraction.
  - **`src/lib/foodSeed.ts`** — one-time backfill mining `meals.ingredients` JSON
    into macro-less `foods` rows with real usage history, gated by a `meta` flag.
    Found and fixed a real bug during testing: React 18 StrictMode double-invokes
    effects in dev, and the flag-check-then-write wasn't atomic, so two concurrent
    calls both tallied and both wrote — doubling every count. Fixed with an
    in-flight promise guard; verified fixed (11/10 counts, not 22/20) and
    idempotent (re-mounting after the flag is set does nothing).
  - **`src/lib/foodPatterns.ts`** — `rankFoodsForSlot`, scored multiplicatively
    (`uses × (1 + recency) + seed × 0.5`) so ten uses six weeks ago rank below six
    uses yesterday. Ranked once per slot selection, not on every item-list change
    — the grid must not reshuffle mid-build.
  - **AI triple for new ingredients** — `FOOD_TOOL` (`record_food_profiles`,
    array-shaped so "one new ingredient" and "fill in the N the backfill left
    macro-less" cost one request either way) in `ai/schemas.ts`,
    `foodProfileSystemPrompt` in `ai/prompts.ts`, `describeFoods()` in
    `ai/anthropic.ts` with clamps (kcal 0–900, per-100g macros 0–100, serving
    1–2000; anything clamped drops to `confidence: 'low'`) since these numbers are
    written once and trusted for months. **Verified live**: avocado, rolled oats
    (correctly 379 kcal/100g **dry**, not the ~130 a cooked-weight mixup would give
    — the exact threefold error the prompt warns against), chicken breast, and an
    ad-hoc "quinoa" typed mid-build all returned accurate, sensibly-stated values.
  - **UI** — `MealBuilder.tsx` (day → slot → ranked ingredient grid → item rows
    with a stepper/exact-grams toggle/collapsible prep chips → sticky running
    total → optional "Refine all with Claude" comparison → save), plus
    `IngredientGrid`, `BuildItemRow`, `NewIngredientField` (checks `findFoodByKey`
    before ever calling the API), and `FoodPickerSheet` (search/edit/archive/merge
    over the full ingredient library — copies `QuickLogSheet`'s bottom-sheet
    wrapper). Wired into `NutritionTab` as a third, now-primary chooser button
    ("Build from ingredients"); `Edit`/`Duplicate` on a built meal route into the
    builder instead of the plain review form when `mealItems(id).length > 0`.
  - **Verified live end-to-end** (real API key, both themes, mobile width): built
    a 3-ingredient dinner from the ranked grid (tap-to-add, tap-again-increments,
    "Fill in the missing" batch lookup, prep tag, save) — totals matched the sum
    of the rows every time; edited it back open with items correctly pre-filled;
    changed a serving and prep tag and saved — confirmed same meal ID (an update,
    not a duplicate) with fresh `meal_items` rows; typed a brand-new ingredient
    mid-build; opened the picker sheet and edited a food's macros in place;
    Settings → Data panel's `foods`/`meal_items` counts matched; Insights charts
    (which now read the mass-weighted `food_groups` from a couple of these test
    meals) rendered with no console errors, both themes, mobile width.
  - **Not yet exercised**: `FoodPickerSheet`'s merge-on-rename-collision path
    (code follows the same confirm-then-merge pattern as the rest of the app, but
    wasn't hit in this session's testing) and the barcode/brand columns (unused
    until F-4).

- **Metric scales & supplement suppression** (2026-08-12) — ad-hoc track names no
  longer default to a 0-180 **minutes** slider. `scaleForTrack()` now infers: a
  duration has to be positively identified (category `activity`/`practice`, or a
  duration-shaped name), everything else is a **0-10 intensity**. Registered
  muscle soreness / muscle stiffness / headache / nausea / fatigue / brain fog
  (symptoms) and brain clarity / focus (wellbeing, high-is-good); `TrackDef` gained
  an explicit `category` so wellbeing-group tracks stop being stored as `release`.
  Values are clamped into range on read (`clampToScale`), so a pre-fix "45 min" of
  soreness shows as an out-of-range 10 waiting to be re-saved rather than silently
  pinning the slider. Supplements are excluded from Quick entry, the Insights
  tap-to-log chips and the Insights "Other" charts (`src/lib/hiddenMetrics.ts`),
  and the extraction prompt now forbids filing a supplement/medication/food as a
  track at all. Plus a per-row **✕ hide** with a Hidden/restore section, persisted
  in the DB `meta` table so it syncs across devices.

- **Meal-logging discrepancy vs. Cronometer, root-caused** (2026-08-15) — compared
  a real Cronometer-logged lunch (4 eggs, FLIK carrots, broccoli raab, feta — 816.5
  kcal / 61.1g protein, from four brand/NCCDB-verified products) against the same
  meal entered all three ways in-app:
  - **Photo** (790 kcal / P45): close on calories, protein 26% low — a single-image
    vision estimate can't verify exact quantities or brand-specific density (generic
    "broccoli" vs. the specific low-cal "broccoli raab"); inherent to photo estimation,
    not a bug.
  - **Dictation** (920 kcal / P50 / F68): overshoots mainly because the user
    mentioned "olive oil and balsamic dressing" with no quantity, and the model
    estimated 1.5 tbsp/1 tbsp for them (~137 kcal, ~20g fat) instead of asking —
    `mealSystemPrompt` already says to raise a clarifying question when a hidden/
    unquantified ingredient materially affects the estimate; it didn't here. Left
    as-is for now (see decision below).
  - **Tap-builder "usual ingredients"** (909 kcal, later corrected) — this one
    *was* a bug, not an estimation gap: the ingredient grid had two separate `foods`
    rows both named "carrot" (`Carrot` and `carrot`), so tapping both chips double-
    counted the same real ingredient with no warning. Root cause: `name_key`
    deliberately has no unique DB index (a Dropbox multi-device merge can produce
    exactly this), and nothing ever re-swept existing duplicates — the app only
    prevented *new* ones via `findFoodByKey`.
  - **Fixed**: [`src/lib/foodDedupe.ts`](src/lib/foodDedupe.ts) — `dedupeFoods()`
    groups all foods by `name_key`, keeps the best row (has real macros > higher
    `seed_count` > older), and merges the rest into it via the existing
    `mergeFoods()` (remaps any `meal_items.food_id`, sums usage). Runs on every
    Nutrition-tab mount (not gated one-time, since sync can reintroduce a dup),
    right after `ensureFoodSeed()`. Verified in the dev DB: seeded a duplicate pair
    with a `meal_items` row pointing at the loser, reloaded, confirmed one row
    survives with summed `seed_count` and the meal_item's `food_id` remapped.
  - **Not fixed, and not a code bug**: the generic-nutrition-lookup vs. Cronometer's
    verified branded database will never match exactly on any of the three entry
    paths — `foodProfileSystemPrompt` deliberately gives generic USDA-style values,
    Cronometer's 816.5 kcal came from four specific verified products. This is a
    ceiling on accuracy, not something to chase further without a real food
    database behind the app.

- **Phase G-1 — dictation stopped destroying manual entries; Log screen halved in
  height** (2026-08-19). Six changes, one root cause between them: nothing between
  Claude's output and the database.
  - **The sleep data-loss bug, root-caused and fixed.** `saveDiaryExtraction()`
    handled a wellbeing record with `DELETE FROM wellbeing WHERE date = ?` followed
    by an INSERT listing only 8 of the table's 11 columns. It carefully carried
    `energy` / `mood` / `notes` forward — but `sleep_start`, `sleep_end` and
    `sleep_quality` (added later, schema v9) were never added to that INSERT, so
    **every dictated entry mentioning energy or mood silently wiped that day's
    saved bedtime, wake time and felt quality**. Same trap in `deleteEntryRows()`:
    deleting (or re-analyzing) an entry took the day's sleep and the quick-entry
    `*_notes` with it, even though the extraction can never set them. Both fixed,
    both regression-tested against the live path.
  - **Editable, conflict-flagged review step** (`src/lib/diaryReview.ts` +
    `ExtractionReview` in `LogTab`). The preview used to be read-only text that went
    straight to the DB. Now every number Claude produced has a −/+ stepper, every
    record has an include toggle, and anything that would land on a value already
    stored for that day shows `was 7 · Keep` plus a banner counting them. **The
    default on a conflict is his value, not Claude's** — the extraction has to be
    accepted to win.
  - **Prompt tightened** so Claude stops inventing `energy` / `mood` / `stress_load`
    from the tone of an entry; it must now ask in `follow_up_questions` instead.
  - **5-minute sleep picker** (`src/components/TimePicker5.tsx`). `step={300}` on
    `<input type="time">` shipped in `bd97089` and never worked: WebKit applies
    `step` to validation only, and iOS's wheel still offers all sixty minutes. Two
    native `<select>`s instead — each renders as its own iOS wheel, and the options
    *are* the allowed values. Same `'HH:MM'` in and out, so `sleepDurationMin()` and
    `upsertSleep()` are untouched. An off-grid legacy value (23:07) is offered as its
    own option rather than silently snapped.
  - **Half-step stool consistency** — `stool` step 1 → 0.5. `rollup: 'last'` already
    prevented a 2-and-6 day averaging to a misleading 4; `tracks.value` is REAL and
    SQLite's INTEGER affinity stores 4.5 unchanged, so no migration.
  - **Log screen: three lines per metric → two.** Slider, note pen and Save now share
    one row; the ✕ hide button moved into the note panel, where it costs nothing on
    every other row. Group headings (Movement / Practice / Health & pain / Wellbeing /
    Other) fold away, with the open/closed set persisted in `meta.collapsed_groups`
    (`src/lib/uiPrefs.ts`) so it syncs to the phone like `hidden_metrics` does. All
    five headings now always render — G-2's per-group "+" needs to be reachable in an
    empty group.
  - **Icons** (`src/components/metricIcons.tsx`) — 33 hand-drawn inline SVGs in the
    existing `icons.tsx` style, no new dependency, plus a per-group fallback so a
    dictation-invented name still gets a glyph. Tinted with each metric's own colour
    and used in the Log rows, the quick-log/add/hidden chips, the Insights tap-to-log
    grid, the chart legends and the section headers.
  - **A theme bug fixed on the way:** the amber warning tones were literal Tailwind
    `text-amber-200/300`, near-invisible on parchment. They now go through
    `--warn-rgb` / `--warn-text` and the `.warn-box` / `.warn-chip` / `.warn-dot`
    classes, which flip with the theme like every other colour in the app. This also
    makes the pre-existing "Backfilling…" and "Editing an existing entry" banners
    readable in light mode.
  - Verified in the Browser pane against seeded data in both themes, no console
    errors. The regression test that matters: sleep 23:00→07:00 quality 8 + energy 7
    saved by hand, then a dictated entry setting energy 9 / mood 8 / stress 6 /
    meditation 25 / Bristol 4.5 — after tapping **Keep** on energy and unticking the
    knee-pain record, the DB held energy **7**, mood 8, stress 6, meditation 25,
    stool **4.5**, no knee pain row, and sleep **23:00 / 07:00 / 8 fully intact**.

- **Phase G-1.5 — the sleep picker back to a wheel, a working "get the new build"
  control, and saving a dictation without Claude** (2026-08-19). Three items straight
  off his G-1 phone report; two of them were blocking his ability to test anything.
  - **Sleep picker is a two-column wheel again** (`src/components/TimeWheelSheet.tsx`).
    G-1's two `<select>`s enforced the 5-minute step correctly but cost a separate
    tap-and-dismiss for the hour and again for the minutes. `TimePicker5` is now just
    the trigger — a field-shaped button showing `23:45` — and tapping it opens a sheet
    with hours and minutes as two scroll wheels side by side. Scroll-snap rows,
    two-row spacer padding so the first and last value can reach the centre, a
    highlight band behind the middle row, and the selection read back off `scrollTop`
    on a ~120 ms debounce (iOS has no `scrollend` before 17, so the debounce is the
    mechanism, not a fallback). Verified that a flick landing mid-row (367 px) snaps to
    360 and reads back as `45`. Same `'HH:MM'` API, so `SleepCard` never changed.
  - **App updates, root-caused.** `vite.config.ts` had `registerType: 'autoUpdate'`
    and **nothing in the app ever called `registerSW`** — registration was the script
    vite-plugin-pwa injects into `index.html`. A new worker is therefore only fetched
    on a real navigation, and an installed iOS PWA resumed from the background
    essentially never performs one; that is why pull-to-refresh kept serving the old
    build. Now: `src/lib/appUpdate.ts` registers explicitly and holds the
    registration, checks on every return to the foreground (throttled to once a
    minute — the one moment a standalone PWA reliably gets), and `registerType` is
    **`'prompt'`** so a new build never reloads the page underneath a half-written
    dictation or an unsaved slider. A banner in `App.tsx` and an **App version**
    section in Settings (build stamp + short git SHA via a `__BUILD_ID__` define) put
    it under his thumb. Confirmed in the built `dist/sw.js` that `self.skipWaiting()`
    is now gated behind the `SKIP_WAITING` message handler and `clientsClaim` is gone
    — i.e. prompt mode really took effect.
    **Note for the first deploy after this:** the worker already installed on his
    phone is the old `autoUpdate` one, so it will swap itself for the new one without
    asking. The prompting behaviour starts from the version *after* this one.
  - **"Save without Claude"** — `entries.processed` has existed since the first schema
    and had always been hardcoded to `1`, because the only save path ran through
    Claude. `saveRawEntry()` writes `processed = 0` with no derived rows, so a note
    needs no API key, no network, and — the point — puts nothing into
    `tracks`/`wellbeing`/`day_context`. Verified: a note reading "Energy 2, mood 3"
    left the day's energy at 7 and mood at 8. Unprocessed entries carry a **note
    only** chip and offer **Process with Claude now**, which reuses the existing
    `startEdit` → `confirmSave` path, so capture-now-process-later cost no new code.
    `loggedDates()` already unioned `entries.entry_date`, so a note still marks its
    day on the strip.
  - Verified in the Browser pane in both themes, no console errors, and the G-1
    regression re-run clean after the `queries.ts` change (sleep survives a dictated
    entry and survives deleting it).

- **Phase G-1.6 — the sleep wheel rolls past midnight, and moves like a wheel**
  (2026-08-19). Two touches off his G-1.5 report ("all working", plus these).
  - **Hours and minutes wrap.** Each column now renders its values five times over
    and opens in the middle copy, so 23 rolls straight on to 00, 01 — a 23:55 bedtime
    no longer means scrolling the whole way back up — with two full cycles of
    headroom in each direction. Deliberately NOT an infinitely recentring wheel: that
    needs a silent `scrollTop` jump the moment a flick settles, and the Browser pane
    stopped emitting scroll events partway through this session, so there was no
    honest way to verify it. Five copies cost 120 rows of nothing and cannot misfire.
  - **Motion.** The highlight used to change only after the 140 ms settle, so the
    wheel looked frozen while it was moving — that was the "could be smoother". The
    active row is now tracked every animation frame during the scroll (local state;
    the parent is still only told once it stops, so a flick past twenty values
    doesn't re-render the sheet twenty times). Rows also shrink and fade with
    distance from the centre, and a mask dissolves the values at the top and bottom
    edges, so the column reads as a curved surface rather than a list in a box.
  - Verified in both themes: the hour column shows 21 · 22 · **23** · 00 · 01 in
    place, the minute column 50 · 55 · **00** · 05 · 10, a flick landing mid-row
    still commits a whole value, and 5 × 24 = 120 rows render per hour column.

- **Phase G-2 — checkmark metrics, intensity, and categories he defines himself**
  (2026-08-19). The second half of the original Phase G ask. **Schema v13** — the
  first schema change since v12; `runMigrations()` adds the two new columns on open
  and existing rows are untouched (verified against the live 57-row `tracks` table).
  - **A boolean metric kind.** `TrackDef.kind: 'scale' | 'bool'` renders a Yes/No
    toggle instead of a slider, in both `QuickRow` and `QuickLogSheet`. Nothing in
    the registry could express a yes/no before, and the next two items both needed
    it, so it exists once.
  - **Warming bottle** is now a registered checkmark metric, in the Log panel and
    the Insights tap-to-log grid. The Insights **"Warming bottle"** stat counts the
    **union** of the dictation-extracted `gut_events.warming_bottle_needed` days and
    the new track's days — verified that a day logged both ways counts once, not
    twice. Kept out of the Pain chart on purpose: a 0-or-1 series pinned to the floor
    of a 0-10 axis is a flat line that says nothing.
  - **Intensity on duration metrics.** `tracks.intensity` and
    `segment_values.intensity` (1 low / 2 medium / 3 high), threaded through
    `upsertTrackValue` → `writeMetric` with the same tri-state carry-forward `notes`
    already had — `writeTrackRollup` is a DELETE+INSERT, so an omitted intensity has
    to be re-read and re-written or it is destroyed. Verified all three states: omit
    keeps, explicit value sets, explicit null clears, both through the data layer and
    end-to-end through the UI. Shown as **L / M / H pills on the row's header line**,
    beside the value rather than below the slider, so "how hard" sits next to "how
    long" and costs no extra height. Only for `min` metrics.
    **Captured but not yet charted:** `PlateauChart` is hand-rolled SVG with no
    tooltip, so there is nowhere honest to surface it in Insights yet. The data
    starts accumulating now; a chart for it is a later iteration.
  - **Computer time** — a `min` metric with a 720-minute ceiling (180, the movement
    default, clips a working day at lunchtime) and a new optional
    `TrackDef.quickStep` so its one-tap chip adds **30** min instead of 5.
  - **Categories he defines himself** (`src/lib/customMetrics.ts`). A JSON array in
    the `meta` table, modelled on `hiddenMetrics.ts`, merged into the registry by
    `allTrackDefs()`. The registry is **pushed** into `metrics.ts` via
    `setCustomTrackDefs`, not pulled — `db/queries.ts` imports `metrics.ts`, so a
    metrics → customMetrics → queries edge would close an import cycle. Everything
    downstream (`scaleForTrack`, `colorForTrack`, `rollupFor`, `canonicalTrackName`,
    `storeForName`) already routes through `defForName`, so a custom metric behaves
    like a built-in for free. A **+** on each of the five group headings opens a
    sheet: name, shape (Duration / Rating 0-10 / Yes-no / Number), lower-is-better,
    and an icon. Reloaded onto the registry after a Dropbox pull or a `.db` import,
    since those replace the whole database. Deleting a category forgets the
    definition only — the history stays and keeps its Insights chart, matching the
    hide-scope decision at the top of `hiddenMetrics.ts`.
    Proof it really resolves through the registry rather than the generic fallback:
    a custom **checkmark** called "Flossing" still renders as a **switch** after a
    full reload, where the fallback would have given it a 0-10 rating slider.
  - **Supplement editing.** `updateSupplement(id, patch)` writes only the keys
    present, through a column whitelist. The card gains an inline editor for name,
    composition, check-in interval, **start date** and **end date** — on both the
    active and the stopped list. Clearing "Until" puts a stopped supplement back on
    the active list and restarts its check-ins. Before this the only options were
    Stop and Delete, so fixing a typo meant losing the accumulated check-in notes.
  - **"Log an event" → "Mark a change"**, moved below Supplements and re-described.
    It is a dated reference line across the charts, not a number tracked over time,
    and sitting between the sliders and the supplements it competed with both for
    "add something" attention.
  - Verified in both themes with no console errors after a clean reload and a walk
    of every tab. The boolean toggle and the intensity pills use the brand accent
    when set rather than the metric's own hashed hue — a full-width button in a
    random colour reads as a warning, not a tick.

- **Phase G-3 — hours, intensity everywhere it belongs, a real icon library, and
  the supplements/markers overlap resolved** (2026-08-20). No schema change.
  - **Computer time in hours, half-hour steps.** Added a general
    `TrackDef.display` ({ unit, per, step }) plus `displayScale` / `toDisplay` /
    `fromDisplay` / `formatValue` in `metrics.ts`. The value is still **stored in
    minutes** like every other duration, so it sums, charts, rolls up and exports
    with them; only the three conversion points know about hours. Verified the
    round trip: 7.5 on the slider → **450 min, unit 'min'** in the database, and the
    Insights card reads "Computer time (h) · latest 7.5" rather than 450.
  - **Intensity is now an explicit property** (`TrackDef.hasIntensity`) instead of
    being inferred from `unit === 'min'`. **Release** gets Low/Med/High alongside its
    percentage — two different questions, and the stored % history stays comparable.
    Computer time explicitly opts out.
  - **Icon library: 33 → 72 glyphs**, all hand-drawn in the same style. The new ones
    are the general catalogue for categories he invents: nature, fire, sailing, kite
    surfing, kayaking, surfing, climbing, skiing, ball/basketball/racket/volleyball/
    golf, hiking, mountain, sun, water, coffee, food, pill, heart, people, phone,
    book, music, create, work, travel, car, bed, shower, massage, tooth, paw, clock,
    star, boxing, rowing, horse.
    - **Search with synonym tags** — "ball" finds ball/basketball/volleyball,
      "outdoors" finds nature/hiking/mountain, "wind water" finds kite surfing
      (every typed word must match, so more words narrow).
    - **Emoji fallback.** Anything the catalogue lacks: type an emoji from the
      phone's own keyboard. Stored as `emoji:🪁`, rendered inline at glyph size so
      it lines up with the drawn icons beside it.
    - **A bug found while testing this:** the picker was drawing the group's three
      dots for half the catalogue, and footprints for "hiking". `MetricIcon`
      resolves through `defForName`, which is right for a row in the Log tab and
      wrong for an icon picker — "hiking" matched the *walking* definition's regex,
      and "nature" matched nothing and fell through to the group glyph. Added
      `GlyphIcon`, which draws a catalogue entry by its own name with no metric
      resolution in between. Verified afterwards that all 72 entries draw distinct
      markup (which also caught Music and Dancing sharing the musical-note shape —
      Music is now headphones).
  - **Adding a category now asks about intensity** ("Also ask how hard it was"),
    defaulting on for a duration and off for a weight, and hidden entirely for a
    yes/no. Stored as `CustomMetricSpec.hasIntensity`.
  - **Supplements vs "Mark a change" — the overlap, resolved.** They were never the
    same thing (a regimen with a dose, an end date and a check-in rhythm, versus a
    dated line across the charts), but the design hid that: "Mark a change" offered
    **Supplement** as its default kind, and adding a real supplement drew no line at
    all. Now Insights **derives** each supplement's start and stop markers straight
    from the supplements table. Derived, not written as `events` rows, so renaming a
    supplement, correcting its start date or deleting it updates the markers with no
    bookkeeping, no extra column and nothing to migrate. Verified: a supplement with
    no `events` rows at all draws "Started …" and, once given an end date, "Stopped
    …". "Mark a change" loses the Supplement kind (now Diet / Medication / Life /
    Other), says what it is for, and says explicitly that supplements don't belong
    there.
  - Verified in both themes, no console errors after a clean reload and a walk of
    every tab.

- **Phase G-4 — start/end dates on a new supplement, more check-in options, and
  legible steppers** (2026-08-20). No schema change.
  - **Start/end date on the FIRST add, not just Edit.** The add form silently used
    "today" as the start date and had no way to set an end date, so a supplement
    that actually started last week — or a course that already finished — needed a
    trip to Edit right after Add to correct it. Both fields are now on the add form
    itself, defaulting to the day being logged for and blank. Setting an end date on
    first add puts it straight on the **Stopped** list (verified: `end_date` set,
    row does NOT appear in `activeSupplements()`); leaving it blank keeps it active
    (verified: `end_date` null, `Stop` button present). Since Insights now derives
    supplement markers from this table (G-3), a backfilled supplement's start/stop
    lines are correct from the first save, no separate marking step.
  - **Check-in choices: 1d / 2d / 3d added** alongside the original 7 / 14 / 30, on
    both the add form and the editor (one shared constant, so both stay in sync).
    Verified `checkin_days` stores exactly the tapped value and the editor shows the
    right chip pre-selected on reopen.
  - **The review-screen +/− steppers, resized.** 28px plain outline squares → 40px
    circles with a 2px accent-coloured ring, matching text colour and glyph size —
    up from `h-7 w-7 border border-ink-700` to a dedicated `stepBtn` class reading
    `var(--accent)` for both border and text, so it flips with the theme like every
    other accent use in the app. Verified in both themes; still increments/decrements
    correctly, still respects each field's min/max/step.
  - Verified in both themes, no console errors after a clean reload and a walk of
    every tab.

- **Phase G-5 — a supplement can be skipped for a day or paused for a stretch**
  (2026-08-20). **Schema v14.** First half of the two-part plan at
  `~/.claude/plans/implement-general-modifications-and-foamy-reef.md`; G-6
  (customisable categories) is the other half and is not started.
  - **The gap this closes.** Supplements had no day-level record at all, and no way
    to say "paused" — the only way to stop the check-ins nagging was to set an end
    date, which claims the supplement was *stopped*. A pause and a stop are
    different facts and were collapsing into one.
  - **`supplements.paused_since`** (null = not paused). `activeSupplements()` now
    means *not stopped AND not paused*; `pausedSupplements()` is new;
    **`pendingSupplementCheckins()` gained `AND paused_since IS NULL`** — that is the
    entire point of a pause. Verified end to end: pausing moves it off Active,
    leaves `end_date` **null**, and silences a check-in that was due; resuming
    restores all three.
  - **`supplement_skips` (id, supplement_id, date)** with a **unique index on
    (supplement_id, date)**. Only exceptions are stored — taken is the assumption,
    since these are taken almost every day and a row-per-day-per-supplement would be
    thousands of rows recording "yes, as usual". Verified the index actually holds: a
    second raw INSERT for the same (supplement, day) is **rejected by the UNIQUE
    constraint**, and two `toggleSupplementSkip` calls fired without awaiting between
    them still leave at most one row.
  - **The skip follows the LOGGED date, not today** — the Log tab is date-driven, so
    marking a missed dose while backfilling has to write against that day. Verified:
    with the day picker on Aug 16 and the real date Aug 20, the row landed on Aug 16.
  - **Card is three sections now** — Active, `Show paused (n)`, `Show stopped (n)` —
    matching the existing collapsed-section pattern. Active rows carry a
    **"Not taken <date>?"** toggle that flips to a `.warn-chip` reading
    "✕ Not taken <date>". The editor gained **Pause / Resume** with one line making
    the distinction explicit.
  - **Insights** derives a **"Paused …"** marker from `paused_since`, alongside the
    Started/Stopped ones added in G-3 — still derived, still **zero rows in
    `events`**, so it follows renames and deletions for free.
  - **A bug found while testing:** the add form's "Started" date used
    `useState(date)`, which only reads the prop on first render — so swiping the day
    strip to backfill left it stuck on whatever day the card mounted, and a
    supplement added while logging last Tuesday would have been dated today. The
    whole card is date-driven; that default now is too.
  - `deleteSupplement` also clears the supplement's skip rows (no FK cascade anywhere
    in this schema), and `supplement_skips` is in `TABLES` so it appears in the
    JSON/CSV exports and in the devtools wipe.
  - Verified in both themes, migration checked against the live database (v14, both
    additions present, every existing supplement row untouched), clean reload, every
    tab walked, no console errors.

- **Phase G-6 — fully customisable categories, with each one getting a real
  Insights chart** (2026-08-20). No schema change — everything lives in `meta`,
  same as `custom_metrics` and `hidden_metrics`. Second half of the plan at
  `~/.claude/plans/implement-general-modifications-and-foamy-reef.md`; G-5
  (supplement pause/skip) was the first half.
  - **The five categories are no longer hardcoded.** `src/lib/groups.ts` stores one
    JSON blob (`labels`, `custom`, `order`, `assignments`) in `meta`, pushed into
    `metrics.ts` via a setter at boot / after a Dropbox pull / after a `.db` import —
    same one-way wiring `custom_metrics` already uses, for the same reason (avoids
    an import cycle back through `db/queries`). `MetricGroup` stops being a fixed
    union and becomes a plain string; `groupForTrack()` gained one line — an
    explicit assignment beats the metric's own registered group — which is what
    lets **any tracked item move into any category**, built-in or invented.
  - **A real bug, found and root-caused while testing this:** the very first
    category ever created on a fresh database always landed in the registry
    **twice**. Cause: `parse()` returned the SAME shared module-level `EMPTY` object
    by reference whenever nothing had been saved yet, and every mutating function
    (`addGroup`, `renameGroup`, …) wrote directly onto whatever `groupsConfig()`
    handed it, assuming a private copy. `addGroup`'s own `cfg.custom.push(...)`
    therefore mutated the shared object mid-call, and the `allGroups()` call three
    lines later — reading that same shared object again — saw the brand-new
    category as already-known and wrote it into `order` a second time. Fixed by
    having `parse()` construct a fresh object on every call; added a `Set`-based
    de-dup in `allGroups()` itself as a second line of defense, since a duplicate
    key there is a duplicate React list key, not just bad data. Verified with a
    from-scratch `addGroup()` call: exactly one entry, before and after a reload.
  - **Editing.** Each Log-tab heading now has a **pen** beside its existing `+` —
    rename, pick an icon (same search-and-emoji catalogue as custom metrics), move
    up/down, and delete-if-custom (reassigns its members to Other; their history is
    untouched — same principle as hiding a metric). A **"+ New category"** button
    sits below the last heading. Each row's note panel gained **"Move to another
    category"**. Built-ins can be renamed and reordered but not deleted — metrics
    fall back to `other` when nothing else claims them, so a database missing that
    key would have rows pointing nowhere.
  - **Replaced `window.prompt()` before it shipped.** The first pass at "+ New
    category" used a bare browser prompt; caught in review as a bad fit — every
    other "add" surface in the app (`AddMetricSheet`, `EditGroupSheet`) is a proper
    bottom sheet, and standalone iOS PWAs render `prompt()` inconsistently. Replaced
    with `NewGroupSheet` (name + the same icon picker) before any phone testing.
  - **The part that matters: Insights chart routing is now data-driven.** The three
    hardcoded blocks keyed to the literal strings `'movement'`/`'practice'`/
    `'symptom'`, plus the catch-all "Other" list, are replaced by one loop over
    `allGroups()` that picks the chart from what's actually IN the group: every
    member a duration → the same rounded-plateau chart Movement always drew; every
    member a 0-10/percent rating → the same multi-line chart Pain always drew;
    anything mixed → one small card per metric, as "Other" always gave a leftover.
    **Verified end-to-end, not just read the code:** created a "Sports" category →
    moved *dancing* (a duration metric with 8 days of real history) into it → it
    immediately got its own **"Sports (min)"** plateau chart, Movement's chart lost
    dancing and kept biking, and all 8 days of history moved with it (not just new
    entries). Moved *knee pain* into the same category next to dancing → Sports
    correctly switched to the mixed shape (one card each) since it no longer holds
    one uniform unit. Deleted the category → both metrics fell back to Other with
    every row intact.
  - **`stomach pain` verified appearing in both charts** (Health & pain **and**
    Illness & gut, as "Gut pain") — the one deliberate exception the refactor had to
    preserve, confirmed by seeding a real row and checking both chart legends.
  - **Nutrition's position moved** — from between Pain and Other to after the whole
    category loop. It isn't a metric category, so it no longer needs to be spliced
    into the middle of one; flagged explicitly below rather than left for him to
    notice on his own.
  - Verified in both themes with real click-driven UI passes (not just calling the
    library functions directly): the edit sheet, the move sheet, rename+reorder
    surviving a full reload. Clean reload, every tab walked, no console errors from
    the current state (confirmed by timestamp — stale warnings from mid-session
    testing, predating the singleton fix, don't reappear on a fresh reload).

- **Phase G-7 — hours-based durations, and an Insights page he arranges himself**
  (2026-08-20). No schema change. Second G-7 round after G-5 (supplements) and G-6
  (categories) both shipped and were confirmed working.
  - **An hours option for duration metrics.** `CustomMetricSpec.durationUnit` reuses
    exactly the store-in-minutes/show-in-hours mechanism Computer Time already had
    (G-3's `TrackDef.display`) — same numbers (12h ceiling, half-hour steps,
    30-minute quick-log tap), so a metric like "Phone use" sums, rolls up and
    charts in minutes underneath while showing and editing in hours. The **+** sheet
    gets a **Minutes / Hours** chip pair, shown only when the shape is Duration.
    Intensity defaults **off** for hours mode (screen time has no "how hard" the
    way a workout does) but the existing checkbox still lets him turn it on.
    Verified: 3h on the slider → **180 min stored**.
  - **Every Insights chart is now foldable and reorderable — the whole page, not
    just within a group.** New `src/lib/insightsLayout.ts`, same pattern as
    `groups.ts`: one JSON blob in `meta`, syncs via Dropbox, survives an
    export/import. Deliberately a **separate** store from the Log tab's own
    collapsed-group state (`uiPrefs.ts`) — confirmed distinct `meta` keys, folding a
    chart in Insights does not fold the matching Log-tab group or vice versa. Click
    a heading to fold its chart(s); small **▲ ▼** buttons — same visual language as
    the pen/`+` pair already on every Log-tab heading — move that section up or
    down the **entire page**, not just against its neighbours in one block. Verified
    a category chart moved all the way above "Wellbeing & sleep", and that both the
    new order and the fold state survive a full reload.
  - **The Illness & gut counters are gone.** Gut episodes / Infections / Warming
    bottle — removed outright per his explicit call, not relocated. The chart itself
    is untouched; the `warmingBottleDays` memo that fed only that row came out too,
    since it was otherwise dead code.
  - **Chart-sharing needed no new mechanism — confirmed, not just assumed.** G-6
    already merges same-shaped metrics in one category onto a single chart. Created
    "Phone use" as an hours-duration metric, moved it and the **built-in** Computer
    time into a new "Screens" category via the existing move sheet, and got one
    real **"Screens (min)"** chart with both as separate lines — Computer time's
    prior logged history moved with it, not just new entries. This was also the
    first real exercise of "Move to another category" on a built-in metric rather
    than a custom one; it worked without any change.
  - The render itself moved from four hardcoded JSX blocks to one array of
    `{ id, title, icon, body }` sections built from the exact same gates each block
    already used (`hasWellbeingSection`, `hasIllness`, a non-empty `groupCharts`
    entry, meals logged), then walked in stored order — so a section with nothing
    in it still doesn't appear, unchanged from before this existed.
  - Verified in both themes: clean reload, every tab walked, no console errors,
    test data (the Screens category, Phone use, layout changes) cleaned up before
    push so the shipped build starts from the same blank state as always.

- **Phase G-8 — fix category chart merging, add a graph-to-graph combine picker**
  (2026-08-21). No schema change. Direct bug report + feature ask after G-7 shipped
  and was confirmed working.
  - **Root-cause fix: `groupCharts` now buckets duration/rating/other independently
    per category**, instead of one all-or-nothing shape decision. The reported bug
    — Computer time and Phone use (both durations) rendering as separate mini-charts
    instead of one shared chart, just because Brain clarity (a rating) shared their
    "Productivity" category — was exactly this: a rating metric mixed in used to
    knock the *whole* category into the "mixed" fallback. Now every duration member
    always shares one plateau, every rating member always shares one line chart, and
    only genuine leftovers (checkmarks, numbers) fall back to individual cards — all
    three can render together under one heading. Verified by reproducing the exact
    scenario (Brain clarity + Computer time + Phone use, all "Productivity") and
    confirming both "Productivity (min)" and "Productivity (0-10)" render together.
  - **Direct "combine" control from Insights itself**, not just the Log tab's move
    sheet. A small **⇄** button next to every legend entry (`PlateauChart` gained an
    `onCombineSeries` prop; the inline rating-chart legend got the same button
    inline) and on every single-metric card, opening `MoveMetricSheet` right from
    Insights. That sheet now takes an optional `membersByGroup` and previews each
    category's current members under its name (e.g. "Productivity — with Computer
    time, Phone use"), so the picker reads as "a list of graphs and what's in them,"
    per his wording.
  - **Deliberately reuses category assignment as the combine mechanism** — the same
    choice already made in G-7 — rather than building an independent chart-membership
    concept. Combining two graphs calls the same `assignMetricToGroup` the Log tab's
    move sheet always used, so moving something from either side changes both its
    Insights chart and its Log-tab section together, never just one.
  - Verified all three render paths where the ⇄ button appears (shared duration
    chart legend, shared rating chart legend, single-metric card) in both themes;
    moved Brain clarity out to "Other" and back via the new control, confirming the
    chart and the member-preview text both update correctly each time. Clean reload,
    no console errors. Test data (temporary "Phone use"/"Water intake" custom
    metrics, the "Productivity" category, their track rows) cleaned up before push.

- **Phase G-9 — hours-unit shared charts, combine everywhere, supplement markers
  scoped to Illness & gut** (2026-08-21). No schema change. Three fixes from his
  G-8 phone report, same day.
  - **A shared duration chart now shows hours when every member prefers hours.**
    The "Productivity" chart (Computer time + Phone use, both hours-mode) was
    still labelled "(min)" with a 0-600 axis — the shared-chart code summed raw
    stored minutes and never consulted each metric's own display unit the way
    the individual-card path already did. `groupCharts` now checks every duration
    member's `displayScale(...).unit`: all-hours converts the whole bucket
    (title, axis, legend unit) to hours at aggregation time; anything mixed or
    plain-minutes is untouched. Verified: the same Productivity scenario now
    reads "PRODUCTIVITY (H)" with a 0-5 axis instead of "(MIN)" with 0-600.
  - **The ⇄ combine control now covers Movement too.** G-8b's button skipped the
    Movement bucket on the assumption a logged activity type (Dancing, Biking)
    couldn't be reassigned the way a tracked metric can — wrong assumption,
    activity types go through the exact same `assignMetricToGroup` (proven back
    in G-6 by moving "dancing" into a new "Sports" category). Verified by
    moving "Dancing" out of Movement into "Other" and back via the new ⇄ button
    — its full logged history moved with it both times, same as any other
    metric. The `membersByGroup` preview lost its Movement exclusion too.
  - **Supplement start/pause/stop markers no longer show up on unrelated
    charts.** They were drawn on every custom category's rating chart (so
    "Productivity (0-10)" — Brain clarity alone — was covered in "Started
    Creatine monohydrate" labels that have nothing to do with it) and on Energy
    & mood. Per his explicit call, restricted to Illness & gut only, the one
    place they're meant to live. Verified: Illness & gut still shows them,
    Productivity (0-10) and Energy & mood no longer do.
  - Verified in-browser: reproduced the Productivity scenario, confirmed the
    hours axis; moved Dancing in and out of Movement; confirmed marker scoping
    on Illness & gut vs. two other charts that used to show them. Test data
    cleaned up before push.

- **G-10 — the day stays put, and a day's logs can move (2026-10-14)** — no schema
  change. His ask: he'd log a quick entry for a past day, the app jumped back to
  today, and a whole evening of tracking landed on the wrong day.
  - **Working day** — new `src/lib/workingDay.ts`, shared by Log and Meals
    (`useWorkingDay()`, `useSyncExternalStore`). It snapped to today in three
    places: `reset()` after every diary save, tab switches (tabs unmount, state was
    `useState(todayISO())`), and iOS reloading the backgrounded PWA. Now persisted
    in **localStorage** (a device-local pointer, not health data — syncing it
    would drag the laptop onto the phone's day). Picking today stores `null` =
    "follow today", so it rolls over at midnight. **6-hour idle reset** (his
    call): untouched for 6h → back to today, so the next morning doesn't log onto
    yesterday. `WorkingDayBar` ("Logging for Tue, Oct 13 — not today · Back to
    today") on Log and Meals whenever it isn't today. Editing an old diary entry
    jumps to its day and returns to the previous day on save/cancel. Meals: the
    form date starts on the working day and returns to it after save; picking a
    date for a NEW meal (form or builder strip) moves the working day, editing a
    saved meal doesn't; Duplicate goes to the working day instead of today.
    Insights' tap-to-log sheet is unchanged (it opens on the tapped date).
  - **Move a day** — `src/db/moveDay.ts` (`planMove` → `applyMove`) +
    `MoveDaySheet`, opened from "Logged on the wrong day? Move …'s logs to another
    date…" under the Log day strip. Everything on the day is listed and ticked;
    untick what belongs where it is. **Clashes are asked, never guessed** (his
    explicit rule): no default, the Move button stays disabled until each is
    answered. One-per-day slots (tracked items, energy, mood, sleep, stress, day
    notes/tasks/travel…): Replace / Keep existing / Merge — Merge only where it
    means something (minutes add, text joins with "; "; ratings can't merge).
    Repeatable kinds (meals, activities, diary entries, gut, infections, events):
    Keep both / Replace existing / Keep existing. **Keep existing leaves the moved
    item on its original day** — nothing is deleted except by Replace.
    Morning/afternoon/evening segments travel with their metric; a minutes Merge
    adds slot-by-slot if both days are segmented, else collapses to one whole-day
    value so the rollup invariant holds. Supplement skips move (a duplicate skip
    just goes); supplement start/stop dates don't. Wellbeing/day_context rows left
    empty on the source day are deleted. One transaction, rolled back on error.
  - **Undo** — `applyMove` returns `exportBytes()` from just before; Undo calls
    `replaceDb(snapshot)`. Offered only until the next DB change (`onDbChange`),
    since restoring after that would also drop whatever was logged since. After a
    move the working day follows the logs to the target day.
  - Verified in-browser (Playwright, 390px, seeded data, both themes): day
    survives save, tab switch and reload; 7h-idle reload returns to today; a move
    with 7 clashes (Replace/Keep/Merge/Keep both mixed) produced exactly the
    expected rows incl. segments and a merged minutes total (30+20=50) and joined
    note; Undo restored the DB byte-for-byte as checked; a clash-free move with one
    meal unticked left that meal behind; Meals builder opens on the working day and
    a builder date pick moves it; Back to today clears the bar. No console errors.
- **G-10.1 — bulk apply counts back from the selected day (2026-10-29)** — no schema
  change. His phone report: on the Insights tap-to-log sheet (Wrist pain, day 18
  selected, today 28) "Apply to last 3/7 days" and "Same for yesterday" counted from
  today, not from the day he'd picked. `QuickLogSheet` sliced the end of the Insights
  spine (always ending today). Now `daysEndingOn(selected, n)` (new in
  `lib/dates.ts`, plain date maths so it can reach before the spine's first day);
  buttons name their real range ("Apply to 16–18 Oct", "Same for 17 Oct") plus a
  "Counted back from …" line. **Notes now copy too** (his ask): the note on screen
  goes onto every day in the range; a day with its own different note keeps it with
  this one appended ("left knee; worse on stairs"), an identical one isn't doubled,
  and with no note on screen every other day's note is left alone. Also fixed a
  pre-existing bug found while verifying: the "Saved …" confirmation under the
  buttons never showed — the reload effect that runs after every save (on
  `version`) cleared it in the same tick; it now clears only on a day/item change.
  Verified in-browser both themes: selected the 19th (today 29th) → 17th–19th got
  6/10 + note, the 17th's existing note kept and joined, today untouched; 7-day and
  day-before variants correct; no-note apply kept existing notes. No console errors.
- **G-11 — edit sleep from Insights, bedtime/wake on the chart (2026-10-29)** — no
  schema change. His ask after confirming G-10.1 works: tap the Sleep chart to edit
  duration and quality, and show (and edit) bedtime and wake time in the same card.
  - **Tap to edit** — both sleep charts take `onClick`; Recharts' `activeTooltipIndex`
    indexes the shared spine, so the tapped column opens new `SleepSheet` on that
    day. The sheet is a `DayStrip` (dots = days with sleep) + the **same
    `SleepCard`** the Log tab uses (bedtime/wake wheels, felt quality, Save sleep) —
    one editor behind two doors, so they can't drift. Duration stays computed, never
    stored: changing a time is how duration changes. An "Edit sleep…" link under the
    card opens it on today.
  - **Bedtime → wake** — a second, stacked chart in the same card on the same date
    axis and margins (a hidden mirror right axis keeps the plot width identical, so
    columns line up with the hours/quality chart above). Times are plotted as hours
    since noon (`clockOffset`) so a night across midnight is one continuous span;
    reversed axis = evening at top, morning at bottom; a shaded band between
    bedtime and wake is the night itself. Axis fitted to his data and snapped to
    2h/4h ticks; tooltip shows real clock times. Put in a stacked panel rather than
    on the hours/quality axes because a clock time on a 0-12 "hours" axis would read
    as a quantity.
  - Verified in-browser both themes with 8 seeded nights incl. 00:45 and 01:30
    bedtimes and one gap: band renders and breaks at the gap; tapping the band chart
    opened the sheet on the tapped day; changing quality + Save wrote the row and
    the chart updated; tooltip "Bedtime : 23:30 / Woke : 07:30". No console errors.
- **G-12 — "apply to earlier days" everywhere (2026-10-29)** — no schema change. His
  ask after confirming G-11: the same day-before / 3-day / 7-day apply as the
  Insights tap-to-log sheet, for the other editors. Asked scope (only Sleep lacked
  it inside Insights); his answer: **Sleep + the Log tab's quick-entry rows**.
  - New `src/lib/applyBack.ts` — `applyTargets(selected)` (day before, 3- and 7-day
    spans ending on the selected day), `rangeLabel`, `mergeNote`. QuickLogSheet now
    uses the same helpers (behaviour unchanged, re-verified).
  - **Sleep** (`SleepCard`, so Log and the Insights sleep sheet both get it): an
    "Also apply to: [17 Oct] [16–18 Oct] [12–18 Oct]" chip row under Save sleep —
    copies bedtime, wake and felt quality onto those nights (overwrites; a night
    has one bedtime, nothing to merge).
  - **Log quick-entry rows** — the chips live inside each row's note panel (the
    pencil button), next to Hide / Move: "Apply 9/10 + note to: …". Kept off the
    row itself because the Log screen was deliberately halved in G-1. Counted back
    from the Log day; a range that includes it saves it exactly as Save would; the
    day-before chip leaves the Log day alone. Copies value, note (same merge rule)
    and intensity if set. In Morning/Afternoon/Evening mode it writes that segment
    on each day, so each day's rollup recomputes correctly.
  - Verified in-browser both themes: Energy 9 + note onto 17–19 Oct (17th's own
    note kept + joined); day-before with no note left notes alone and didn't touch
    the Log day; Morning segment ×3 days → three morning rows, rollups 4; sleep ×7
    nights; Insights sleep sheet shows the chips; Insights tap-to-log regression
    test identical to G-10.1. No console errors.
- **G-13 — move onto an exact chart, with axes per scale (2026-10-30)** — no schema
  change (meta key `chart_assignments`). His ask after confirming G-12: the ⇄ move
  sheet in Insights only offered categories; after a category, let him pick the
  exact chart; differing scales get their own axes; nonsensical combinations or too
  many axes warn and ask first.
  - **`src/lib/chartLayout.ts`** — per-metric `{group, chart}` in meta (synced).
    Chart ids per category: `dur` (shared minutes chart), `rating` (shared 0-10
    chart), `card:<metric>` (a metric's own chart, which others can join).
    `chartFor()` honours an assignment only while the metric is still in that group;
    `assignMetricToChart` clears the entry when it equals the default. `axisKindFor`
    = duration / rating (0-10 and %) / bool / `unit:<u>` / unitless-per-metric.
    `combineVerdict`: same scale → fine; 2 kinds → "adds a 2nd axis"; **warn** on 3+
    axes, a yes/no among numbers, or >6 series; note (non-blocking) when a 0-10 axis
    would mix low-is-good with high-is-good.
  - **Insights `groupCharts`** now yields an explicit `charts[]` per category (members
    by assignment, else by shape; workouts always on Movement's `dur`). A chart's
    KIND comes from its members: all minutes → PlateauChart, all 0-10 → line chart,
    single other → TrackCard, anything mixed → new **`MixedChart`** (Recharts
    ComposedChart: one Y axis per scale, 1st left / 2nd right / further "far
    left/right"; minutes as bars, ratings/numbers as lines, yes/no as dots; legend
    names each item's axis; tap a day to log). Shared charts keep the category
    title; others are titled by their members. Default layout (no assignments)
    renders exactly as before.
  - **`MoveMetricSheet`** — with `charts` (Insights): step 1 category (current one
    now tappable, to move between charts in the same category) → step 2 charts in it
    with a badge each ("same scale" / "adds a 2nd axis" / "⚠ 3 axes"), plus "New …
    chart (0-10)" / "A chart of its own" → step 3 for a warning: why, then "Move it
    there anyway" / "Pick another chart". Without `charts` (Log tab) unchanged; a
    Log-tab category move now also clears the metric's chart assignment.
  - Verified in-browser both themes: knee pain (0-10) onto Practice (min) → "PRACTICE
    (MIN · 0-10)" with 2 axes, bars + line; weight (kg) onto it → ⚠ 3 axes warning,
    back, then Move anyway → 3 axes, kg fitted to its data; tap-a-day opens the log
    sheet; knee pain back to its own Health & pain chart; meta round-trips; default
    charts unchanged; G-10.1 regression identical. No console errors.
- **G-14 — line style per chart (2026-10-30)** — no schema change (meta key
  `chart_styles`). His ask after confirming G-13: some charts curve, some are
  straight; pick the best fit initially, then let him change how points are joined,
  including no line at all (points only, like his 2-reading K-Meditation chart).
  - **`src/lib/chartStyle.ts`** — `LineStyle` = plateau / smooth / straight / step /
    points; per-chart choice in meta (synced), null = auto. **`autoLineStyle`**:
    minutes charts → plateau (unchanged look); every line ≤ 2 readings → points
    only; every line logged on ≥ 80% of days → smooth; anything with gaps →
    straight (a smooth curve across a gap invents a swoop — the long arcs on his
    Health & pain chart). `lineProps()` maps a style to Recharts Line props.
  - **Every line chart** gets a "Lines ▾" control in its header (`ChartCard lines=`;
    `LineStylePicker`): Auto (says what it resolves to) / Smooth / Straight / Steps
    / Points only, plus Plateau on minutes charts. Covered: Energy & mood (Release
    keeps its marker dots), Sleep, Bedtime → wake (own control; the night band
    follows the curve), Stress, Illness & gut, category minutes / 0-10 / mixed
    charts, single-metric cards. A minutes chart set to anything but Plateau is
    drawn by new `DurationLines` (same data; no-entry = 0 except in points-only;
    same tap-a-day, legend, ⇄). Calories/macros are bars — no control.
  - Verified in-browser both themes: autos came out Energy & mood / Stress smooth,
    Illness & gut / Health & pain straight, a 2-reading chart points-only, minutes
    plateau; Points only → no stroke, 14 dots; Steps; Movement → Straight renders
    lines with ⇄ legend, Auto returns it to the plateau; choices survive reload;
    sleep card shows both controls. No console errors.
- **G-15 — the fixed charts' items are movable, behaviour travels (2026-10-30)** — no
  schema change. Answers 🔶 dedicated1 with his pick **(a)**: Energy, Mood, Release,
  Stress, Infection, Stool and Illness & gut's Gut pain can go on any chart, keeping
  what makes them special; other items can also go onto the fixed charts.
  - **`lib/chartLayout.ts`** — two fixed hosts (`fx-wellbeing` = Wellbeing & sleep,
    `fx-illness` = Illness & gut) alongside the categories; `FIXED_DEFAULTS` puts each
    fixed item on its original chart (`energy-mood`, `stress`, `illness`), which
    keeps its old title while it holds any of its own items. `placementFor()`
    replaces `chartFor()`: a fixed item's choice counts wherever it points; a
    category item's counts in its own category or on a fixed chart. Gut pain is a
    separate mirror key `~gutpain` (logs as Stomach pain), so moving it never touches
    Stomach pain's own chart. `directionOf()`: stool is neutral (4 ideal) and doesn't
    vote on axis reversal. `axisKindFor`: '%' is now its own 'percent' kind (0-100) —
    previously % items shared the 0-10 chart and drew off its top.
  - **Insights** — one builder (`groupCharts`) for categories and fixed hosts;
    fixed items are `SeriesSpec`s built from the data the old charts used, carrying
    their behaviour: infection's carried-forward values, stool's ideal-4
    `refLine`, release's own dot and reversed 0-100% axis. One renderer
    (`renderChart`) → PlateauChart / DurationLines for minutes, TrackCard for a lone
    plain item, new **`MetricChart`** (replaces MixedChart and the old rating/fixed
    line charts) for everything else. Hints are composed from what's on the chart
    ("infection carries forward…", "stool: 4 is ideal", "low is good…"). Supplement
    / event markers follow Infection (else Stool, else Gut pain). Sleep stays fixed
    (two-panel, not a metric chart). Saved line styles for the three fixed charts
    keep their old keys.
  - **Move sheet** — the two fixed sections are destinations (step 1); a fixed item's
    original chart is always offered in its home section ("Stress load (its usual
    chart)") even after it emptied and disappeared.
  - **Warming bottle** was in the dedicated list but drawn nowhere since its counter
    was removed — now an ordinary yes/no item with its own small chart, movable.
  - Stool alone on its axis reads as "Bristol 1-7" (domain 1-7); sharing with 0-10
    ratings it sits inside 0-10 as before.
  - Verified in-browser both themes with release, stool, gut-pain and a supplement
    event seeded: default layout = previous titles + the new Warming bottle card;
    Stress → Health & pain (same scale), Infection → Practice minutes (2nd axis,
    still carried forward, marker followed), Stool → its own chart (ideal line kept,
    Bristol axis), Release → Health & pain (reversed % axis), Knee pain → Illness &
    gut; all moved back → `chart_assignments` empty, layout back to default. G-10.1,
    G-11, G-13, G-14 regression scripts all pass. No console errors.

- **G-16 — evening check-in: work & growth, 21:00 reminder (2026-12-04, hTA 16)** —
  schema v15 (one new table, nothing existing altered). His ask: *"a prompt and
  reminder at 21:00 each day to track and report how long I have worked, build my
  growth (facilitation skills, reflection, breath, meditation, physical health,
  etc). Add that in the tracker log page, right above sleep."*
  - **Storage** — new `growth_checkins` (date UNIQUE, `work_min`, `practices` JSON
    `[{key, min|null}]`, `note`, `updated_at`), created by `SCHEMA_SQL`'s `CREATE
    TABLE IF NOT EXISTS` (also when a Dropbox pull is replayed in `replaceDb()`), in
    `TABLES` (exports), `counts()`, `loggedDates()` (day-strip dot), devtools
    seed/wipe. An emptied check-in deletes its row, so "cleared" = "never filled".
    Checked against a scratch copy of the real Dropbox DB (2021 tracks / 103
    wellbeing / 119 meals): schema applies, `integrity_check` ok, counts unchanged.
  - **`lib/growth.ts`** — the practice list lives in meta `growth_practices`
    (synced; Settings → Growth practices: add, rename, reorder, remove). Stable
    `key` separate from `label`, so a rename keeps history. **Breath and Meditation
    are linked** to his existing `breath work` / `meditation` tracks (105 / 92 days
    of history): the card reads their minutes from the track and writes back only
    when changed (keeps the track's note/intensity), so those series don't fork.
    A new practice links only on an EXACT metric name (Yoga, Stretching…) — the
    fuzzy `defForName` would have filed "Voice training" under Exercise.
  - **Log page** — `GrowthCheckinCard` directly above Sleep: hours (−/+ by 0.5,
    chips off/2/4/6/8, free text box that takes "7,5"), practice toggles with
    optional minutes, "What grew today?" note. Card ↔ sliders stay in step
    (a save on either refreshes the other, without dropping slider drafts unless
    a linked track was actually written). **Prompt:** from 21:00, while today's is
    empty, a "🌙 Evening check-in" banner at the top of Log (tap → scrolls to the
    card, outlined); 00:00-04:00 with yesterday's empty → "Last night's check-in is
    still open" (tap → switches to yesterday). Re-checked every minute and on
    return to the app.
  - **Reminder (no server)** — `public/evening-checkin.ics`: daily 21:00 floating
    local time, `VALARM` at the event, link to `…/health-tracker/#log`. Settings →
    Evening reminder → one button + 3 steps. `navigateFallbackDenylist: [/\.ics$/]`
    so the service worker doesn't answer the file with index.html. `#log` now opens
    the app on the Log page. Researched options: (a) .ics calendar alarm — chosen;
    (b) Shortcuts personal automation — works but every option to open a URL lands
    in **Safari, not the Home Screen app** (separate storage → an empty app), and its
    notification adds nothing the calendar alarm doesn't; (c) Web Push needs a push
    server — out by project rule. So: the alarm is the reminder, the in-app banner
    is the prompt, and he opens the app from the Home Screen.
  - **Insights** — third fixed host **Work & growth** (`fx-growth`) with fixed
    items `~work` (hours worked, bars, h axis — via `durByName`) and `~practices`
    (practices done per day, line, 0-based "practices" axis; counts check-in
    practices plus linked meditation/breath logged on the sliders). Both movable
    with ⇄ like the G-15 items, line style per chart; tapping a day on a check-in
    series opens that day's check-in on the Log page. Summary line under the chart:
    work days + average hours, practice days per practice.
  - **Move a day** moves the check-in as one slot (Replace / Keep / Merge: hours
    add, practices combine, notes join).
  - Verified in-browser: real-data copy (Nov 2: breath 15 / meditation 55
    pre-filled; save → one row, meditation 55→60 kept its note, breath untouched;
    move + merge), seeded data both themes (banner with clock faked to 21:00,
    banner → card, card ↔ slider sync both ways, Settings add/rename/link, Work &
    growth chart, tap-a-day, ⇄ to Stress load and back → `chart_assignments`
    empty). `tsc` + build clean, no console errors.

- **G-17 — Requests tab: ask Claude for changes, answered in the app (2026-12-04, hTA 17)** —
  his ask: "the same 'feature request' tab … as the day planner app has". Commit `5cad0be`.
  - **Tab** — 7th in the bottom bar (labels shrunk to 10.5px; fits at 375px), also
    `#requests`. Composer (text, 📎 Add screenshot, paste), status chips, Claude's answers
    under each request, reply box (answering a `question` sets it back to `new`),
    Withdraw/Archive → "Archived", Reopen. Badge on the tab = questions + unopened
    answers. Copied from the Day Planner (`src/planner.html`, v31) incl. its data shape.
  - **Transport** — Dropbox app folder, **not** `health.db` (that file syncs whole,
    newest wins, so a write from the Mac would be lost or would clobber the phone):
    `/requests.json` + `/requests/<id>-<n>.jpg` = `~/Dropbox/Apps/Health Tracker private/`
    on the Mac. Writes: read → merge by id → upload in Dropbox `update` mode at the rev
    read; 409 → re-read, merge, retry. Same request edited on both sides: status/`seen`
    from the newer `upd`, **messages combined** (keyed `from`+`at`), so his reply and
    Claude's answer written at the same moment both survive; comparison ignores key order
    (no endless re-uploads when the Mac writes keys differently). Screenshots: JPEG ≤1600px
    on the device, held in IndexedDB (`ht-store`, keys `rq:<id>`) until uploaded,
    downloaded on demand. Syncs on app start, return to the app, tab open, every minute
    on the tab, and after each action. Code: `src/lib/requests.ts`, `src/tabs/RequestsTab.tsx`,
    `getFile`/`putFileIfUnchanged`/`putFile` in `src/sync/dropbox.ts`, `idbPut/Get/Del`
    in `src/lib/storage.ts`.
  - **Pickup** — procedure + safeguards in `docs/REQUESTS-PICKUP.md` (now 13:00 + 19:00, see pickup1; one
    request per run, asks on anything touching his data/sync/keys, never commits request
    text — the repo is public). **Not created yet: needs his `req1`.** The Day Planner's
    pickup is a *cloud routine* ("Planner change requests check", `7 7-22` Johannesburg)
    working off a private GitHub data repo; hTA has none, so its pickup is a *local*
    scheduled task that reads the Dropbox folder on the Mac.
  - **Found:** the **Dropbox desktop app on the Mac has been quit since 2026-11-04**
    (`~/.dropbox/QuitReports`, no `Dropbox` process). That is why `~/Dropbox/…/health.db`
    is stuck at 2026-11-03 — it says nothing about phone sync. The pickup needs it running.
  - Verified in-browser against DEV `__ht.fakeDropbox({conflictOnce:true})` (in-memory
    Dropbox with real rev checks): send with a pasted screenshot → image uploaded, status
    `sending`→`new`; a write from "the Mac" injected between read and write → 409 → re-read
    → both items kept; Mac answers `question` → badge 2, chip, Claude bubble; reply →
    `new`; opening a `done` answer → `seen`, badge clears; Withdraw → Archived → Reopen.
    Same-request race both ways (stale phone reply vs. Claude's "working"; stale Mac
    "done" vs. his reply) → all four messages kept on both sides, 0 extra uploads after.
    Both themes, 375px. Found + fixed: text typed while a screenshot was still shrinking
    could be overwritten (now functional state updates). `tsc` + build clean, `__ht`
    absent from the production bundle. **Not testable here:** the real Dropbox round
    trip (needs his phone's Dropbox login) — phone checklist items 3-4.

- **G-18 — Requests wait in a private GitHub repo, so the pickup can run in the cloud (2026-12-13, hTA 17)** —
  host1 → a. Commits `cc8ce3e`, `7766cee`.
  - **Where** — new private repo `Leunammih/health-tracker-requests` (`requests.json`,
    `requests/<id>-<n>.jpg`), used for nothing else. `health.db`, photos and their Dropbox
    sync are unchanged. Nothing about requests goes through Dropbox any more.
  - **Phone** — `src/sync/github.ts` (GitHub contents API; a write carries the `sha` it read,
    409/422 → re-read, merge, retry). One fine-grained token per device, limited to that repo,
    in `localStorage` (`ht.requests.gh`), pasted into a "Connect this device" box on the
    Requests tab. Until then requests stay on the device.
  - **Move** — `moveFromDropbox()` runs once per device at the first connect: old
    `requests.json` merged in, screenshots re-uploaded from the device or from Dropbox. The
    Dropbox copies are left alone.
  - **Pickup helper** — `tools/hta-requests.mjs` rewritten: works on a git clone, no key.
    `next` gives one request (none while another run is busy; resumes a run that died after
    3 h). `answer` refuses to close a request with an unread message or a withdrawn one.
    Prompt and schedule: `docs/REQUESTS-PICKUP.md`. **The cloud task is not created yet.**
  - Verified: browser at 375px against DEV `__ht.fakeGithub()` (fetch-level stand-in with
    GitHub's real status codes): wrong, revoked and read-only keys each give a clear message;
    move from device and from Dropbox; conflict mid-write; reply/answer race; umlauts and
    emoji; light and dark theme; no console errors. Real API checked by hand for the 404/409/422 codes and, from
    the browser, the refused-key path. Helper tested against a throwaway git repo incl. a
    phone write in the middle of a push.
    **Not testable here:** a real key on his phone, and the cloud run itself.

## Check on your phone (current)
_Replaced each iteration — this is the list for **G-18** (marker reqkey1). G-17's list was
answered (phone21). G-16's is still open and kept below it (phone20)._

1. **Get the build.** Settings → App version → **Check for updates** → **Update**.
2. **Connect (new, once).** Tap **Requests** → a box "Connect this device (once)" → follow its
   4 steps (GitHub page → Only select repositories → **health-tracker-requests** → Generate
   token → copy → paste → **Connect**). The box disappears, and the bottom of the page says
   "Connected to your private requests folder on GitHub". Failure: a yellow message in the box
   (it says what's wrong with the key).
3. **Your 4 December request is still there.** It shows 📨 **Sent, waiting for Claude**, and
   tapping it shows your text and the screenshot. Top right of the list: "Checked HH:MM · ↻".
   Failure: "⚠︎ …" instead of "Checked".
4. **Unchanged.** The sync badge top right, Log, Meals and Insights behave as before. Settings
   still says **Dropbox connected**: your health data stays there.

### Still open from G-16 (phone20)
_Kept from the previous iteration — no report yet. Schema v15: one new table, nothing
existing changed._

1. **Get the build.** Settings → App version → **Check for updates** → **Update**.
2. **Unchanged first.** Log: dictation box, Sleep, sliders, Supplements, Events as
   before. Insights: every existing chart where it was. Failure: anything missing or
   a slider showing a different value than yesterday.
3. **The card (new).** Log → scroll down past the dictation box → **"Evening
   check-in · work & growth"** sits directly **above Sleep**. Before 21:00 the top
   right says "from 21:00". If you logged Meditation or Breath work today on their
   sliders, those two are already ticked with your minutes.
4. **Fill it in.** Tap **6h** → reads "6 h"; tap **+** → "6,5 h" (6.5 on an
   English-language phone); or type **7,5** in the box. Tap **Facilitation skills** → turns orange with a "min" box (type 60, or
   leave it empty). Type a line under "What grew today?". **Save check-in** →
   "✓ Saved", top right "✓ checked in". Leave Log and come back → all still there.
5. **Same minutes, two places (new).** If **Meditation** isn't ticked yet, tick it;
   put **20** in its min box (replacing what's there), Save → scroll to your Breath
   & Awareness sliders → Meditation shows **20 min**. Move that slider to 25 and
   Save → the check-in card above now shows **25**. Failure: the two disagree.
   Note: un-ticking Breath or Meditation on the card also clears that day's slider
   value — they are one number.
6. **21:00 prompt (new).** After 21:00, with today's check-in still empty: top of
   Log shows **🌙 Evening check-in**; tap it → page scrolls to the card, outlined,
   "🌙 time to check in". Save → banner gone. (Between midnight and 04:00 with
   yesterday empty, it says "Last night's check-in is still open" and tapping it
   switches the day to yesterday.)
7. **The 21:00 alarm (new, one-time setup).** Settings → scroll past **Save goals**
   → **Evening reminder · 21:00** → **Add 21:00 reminder to my calendar** → Safari
   shows the event → **Add All**, picking your Nextcloud calendar. Calendar now has
   "🌙 Evening check-in" every day at 21:00 with an alert. Failure: Safari shows the
   app instead of an event, or nothing happens (then open
   https://leunammih.github.io/health-tracker/evening-checkin.ics in Safari).
8. **Your list (new).** Settings → **Growth practices**: 5 items, Breath and
   Meditation marked "logs to …". Add one (e.g. *Voice training*) → it appears at
   the bottom with no "logs to" tag; tap a name to rename it. Back on Log the card
   lists it.
9. **Insights (new).** New section **Work & growth** — probably at the very bottom,
   because your section order is saved; ▲ moves it up. Grey bars = hours worked,
   green line = practices per day; under it "Worked N days, X h on average ·
   Practice days: …". Tap a day → jumps to that day's check-in on Log. ⇄ moves
   either line onto another chart, like the others.
10. **Sync (new table).** After saving a check-in, the badge top right shows a
    fresh sync; on your other device (laptop) the same check-in appears after it
    pulls. Failure: the other device shows an empty card for that day.

## Open markers
Codes still awaiting Immanuel. Remove each as it is answered.
- ✅ **req1** — answered 2026-12-04 via the master: **(b)**, the pickup talks to Dropbox
  directly → `tools/hta-requests.mjs` (commit `bcd1a76`), prompt adjusted (`2d022ed`).
- ✅ **host1** — answered 2026-12-13: **(a)** private GitHub repo → built as G-18. This also
  closes dbx1 (the Mac Dropbox sign-in isn't needed). Comparison: `docs/HOSTING-OPTIONS.md` (local).
- 🟦 **reqkey1** — create the GitHub key and paste it on the Requests tab (phone checklist 1-3).
  Link: https://github.com/settings/personal-access-tokens/new?name=Health+Tracker+requests&description=Requests+tab+in+the+Health+Tracker+app&target_name=Leunammih&expires_in=none&contents=write
- ✅ **pickup1** — answered 2026-12-13: yes, but **twice a day, 13:00 and 19:00** Johannesburg
  time (he triggers extra checks by hand). Created as cloud task "Health Tracker requests
  check" `trig_01HapqrcRAiQ79YQrqn1iufe` (Sonnet, both repos, no connectors, puts tested
  changes live without asking): https://claude.ai/code/routines/trig_01HapqrcRAiQ79YQrqn1iufe
- 🟦 **pickrun1** — the first test run hasn't happened (my "Run now" from Code was blocked by a
  permission check). After reqkey1, he presses **Run now** on the task page above; then read
  its log: can it clone `health-tracker-requests` (if not: add the repo for Claude at
  https://github.com/settings/installations) and push to `main`?
- ✅ **phone21** (G-17) — answered 2026-12-04 via the master: request + screenshot reached
  Dropbox ("I see it", "Seems to work"). His first real request is waiting there.
- ✅ **dedicated1** — answered 2026-10-30: **(a)**, behaviour travels with the item → built as G-15.
- 🟦 **dupes1** — delete the duplicate 2026-08-05 chicken soup and one 2026-07-19
  quinoa bowl (Meals tab), and the "No supplements in the last four days" event
  (Log tab). Double-counted calories; the "stray reference line on three
  charts" half of this is now moot on its own — G-9 restricted every event/
  supplement marker to the Illness & gut chart only, so it structurally can't
  appear elsewhere anymore. The underlying duplicate rows are still there.
- 🟦 **phone20** — phone report on **G-16** (evening check-in, list under "Still open from G-16").
  Schema v15 (new `growth_checkins` table).
- 🟦 **cal1** — add the 21:00 reminder to his calendar once: Settings → Evening
  reminder → button → Add All → Nextcloud calendar (checklist item 7). Or he says
  `go cal1 nc` and a session creates the recurring event in his Nextcloud calendar
  via the nextcloud MCP (writes to his account, so only on his word).
- 🟦 **phone19** — phone report on **G-15**. Not answered before G-16 shipped; its
  item 7 ("unchanged") is covered by G-16's item 2.
- 🔶 **share1** — how to let other people use the app. Plan written 2026-12-03 by
  hTA 14 in `docs/SHARING-PLAN.md`; that file is local and not committed, because the
  repo is public and the plan names his own metrics. Recommended: (b) first-run
  setup + one-tap Dropbox on a shared app key, and (c) a separate "stable" build on
  a *different origin*, with (e) capped keys as an option. Nothing built. Waiting on
  his answers to §5 of the plan.
  2026-12-12: he wants others to use the app, hosting their own data or with him hosting.
  Recommended: they host (own Dropbox); other people's requests never go into the
  automatic pickup. Pros and cons in `docs/HOSTING-OPTIONS.md` §2.
- 🔶 **scripts1** — `scripts/` (the Nextcloud calendar-sync script from hTA 10,
  2026-07-31) has never been committed. Checked 2026-10-31: placeholders only, no
  secrets. The repo is **public**, so committing it publishes it. Commit it, or add
  `scripts/` to `.gitignore` and keep it local?
- ✅ **phone18** (G-14) — answered 2026-10-30, "Great. Thanks."; picked (a) for dedicated1 → G-15.
- ✅ **phone17** (G-13) — answered 2026-10-30, "Great."; asked why Stress / Illness &
  gut can't be moved (→ dedicated1, answered in chat with options) and asked for line
  styles (→ G-14).
- ✅ **phone16** (G-12) — answered 2026-10-30, "Great. Working as well."; his next ask became G-13.
- ✅ **phone15** (G-11) — answered 2026-10-29, "Great. Working."; his next ask became G-12.
- ✅ **phone14** (G-10.1) — answered 2026-10-29, "Working thanks"; his next ask became G-11.
- 🟦 **phone13** — phone report on **G-10**. Partly answered 2026-10-29: he reported
  the Insights apply-range bug (→ G-10.1) but nothing yet on the working day / Move
  sheet itself.
- 🟦 **phone12** — phone report on **G-9**. Not answered; he moved straight to the
  G-10 ask. Its three checks are folded into item 7 of the G-10 checklist.
- ✅ **phone11** (G-8) — answered 2026-08-21: combine works; three follow-ups
  (hours display, combine everywhere, supplement markers) became G-9.
- ✅ **phone10** (G-7) — answered 2026-08-21, "everything working wonderfully",
  plus the bug report and feature ask that became G-8.
- ✅ **phone9** (G-6) — answered 2026-08-20, "everything's works great".
- ✅ **phone8** (G-5) — answered 2026-08-20, "working great".
- ✅ **phone7** (G-4) — answered 2026-08-20, "much better".
- ✅ **phone6** (G-3) — answered 2026-08-20, "everything is working".
- ✅ **phone5** (G-2) — answered 2026-08-20, "everything works great".
- ✅ **phone4** (G-1.6) — answered 2026-08-19, "working great".
- ✅ **phone3** (G-1.5) — answered 2026-08-19, "all working". The two follow-ups
  (wrapping hours, smoother motion) became G-1.6.
- ✅ **phone2** (G-1) — answered 2026-08-19. Sleep fix and 5-minute steps confirmed
  working; the two-dropdown picker and the stale-build problem came back as G-1.5.
- 🟦 **phone1** — phone report on the metric-scale fix. Never answered, and two
  iterations have shipped over that code since; superseded by **phone2** unless he
  says otherwise.

Answered: 🔶 **hide2** → **a**, 2026-08-12. Hiding a metric suppresses ENTRY only
(sliders + tap-to-log chips); a hidden metric keeps its Insights chart. Recorded at
the top of `src/lib/hiddenMetrics.ts` — don't re-litigate it in a later session.

## Verified against the real database (2026-08-12)
Loaded the live Dropbox file (`~/Dropbox/Apps/Health Tracker private/health.db`,
461 tracks / 64 meals / 32 wellbeing days) into the dev app and walked every tab.
Read-only: worked on a copy, the original was never written to. Result: **no console
errors or warnings on any tab**, and the segment→rollup machinery is provably correct
on the one day segments were used (2026-07-30: minutes sum, ratings average, energy /
mood / stress correctly routed to their own tables). No track value violates its scale.

Fixed as a result: chart event labels truncated to 26 chars (his real labels are full
sentences and ran the height of three charts); `allTrackNames()` now returns one row
per name (mixed categories across a name's history returned it twice, and the
tap-to-log picker could pick the category-less row and mis-scale the slider).

Data issues found, **left for Immanuel to decide** (the app is not wrong, the rows are):
- **6 legacy duplicate (name, date) track rows**, all before 2026-07-29 — from before
  the diary path started replacing instead of stacking. 2026-07-14 knee pain 5 *and* 3;
  07-15 dancing 10 *and* 20; 07-17 meditation 20 twice; 07-22 kite surfing 60 *and* a
  value-less row; 07-23 walking 40 *and* a value-less row; 07-28 infection 6 twice.
  Re-saving that day's slider collapses them (the write deletes by name+date first).
- **2 duplicate meals**: 2026-08-05 "Organic chicken soup with pumpkin" saved twice,
  identical time/macros (double-counts 520 kcal); 2026-07-19 "Quinoa Bowl" logged
  twice 94 min apart at 650 and 560 kcal. Both inflate those days' calorie totals.
- **6 value-less track rows carrying real notes** (e.g. 07-18 knee pain, 07-26
  meditation) — the note is readable in the Log tab but the day is invisible in every
  chart, which filters on `value != null`.
- **An event that isn't an event**: "No supplements in the last four days. First of
  August until fourth of August." is stored as a supplement event and draws a
  reference line across three charts.
- `meal_type` is null on 28 of 64 meals and `food_groups` on 30 of 64 — all pre-D4
  meals, so the food-group chart only really covers the newer half.
- Time-of-day segments have been used on exactly one day (2026-07-30) and never since.

## Open / needs the user (not code)
- **Connect Dropbox (one-time):** register a Dropbox app — App Console → Create app →
  Scoped access → App folder → enable `files.content.read` + `files.content.write` →
  add Redirect URIs `https://leunammih.github.io/health-tracker/` **and**
  `http://localhost:5199/` → copy the **App key** → paste in the app's Settings → Dropbox
  sync → **Connect**. Until then sync is off (app still works locally; export/import is the manual fallback).
- **Try Phase D + D-2 on a phone** — the whole overhaul (plateau charts, tap-to-log
  sliders, day-strip swipe, multi-day/multi-meal toggles, time-of-day segments, sleep,
  single events, the Home tab, the macro/food-group bars) has only been verified with
  seeded data and DEV-only injection in the Browser pane, never against a live Claude
  call or a real touchscreen. In particular: does Claude reliably return sensible
  `food_groups` and `meal_type` values from a real photo/dictation, and does a real
  multi-day segment-entry session (log morning, then evening, on an actual phone) feel
  right.

## Not started — for new sessions
- **Phase C:** ~~(1) bulk/range entry~~ ✅; ~~(2) calorie/protein goals~~ ✅;
  ~~(3) supplements~~ ✅ — Phase C is complete.
- **Phase E:** ~~eating-pattern quick-adds by time of day~~ ✅ — all planned phases (A–E) are done.
- **Phase F — easier meal & ingredient entry** (plan approved 2026-08-05, full detail at
  `~/.claude/plans/lets-add-some-adaptations-clever-blum.md`):
  - ~~F-1: multi-day dictation + photo/text date-time accuracy fixes~~ ✅ (above).
  - ~~F-2: ingredient database + tap-to-build meal builder~~ ✅ (above) — built,
    verified live, and since exercised in real use (the duplicate-`foods`-row bug
    and the dictation-vs-photo backlog item above were both found through it).
  - ~~F-3: multi-meal build session~~ ✅ (2026-08-15, **phone-verified 2026-08-17**)
    — "+ Add another meal" in `MealBuilder` stages the in-progress meal and
    advances breakfast → lunch → dinner → snack without leaving the builder;
    staged cards are tap-to-edit or removable; one "Save all" batch-writes
    everything via the existing `saveBuiltMeal`. Create-mode only — editing an
    existing meal is unchanged. Phone report also caught a small polish bug in
    the same screen (fixed same session, see "Check on your phone" above): the
    "More…" ingredient picker gave no tap feedback.
  - ~~F-4: barcode scanner + Open Food Facts lookup~~ ✅ (2026-08-17) — the last
    iteration in Phase F, which is now complete. Scan a packaged product's
    barcode (live camera, a still photo, or typed by hand, via `zxing-wasm`) →
    Open Food Facts lookup → exact label numbers instead of an AI estimate,
    from three places: **Build from ingredients** (new "⌗ Add via barcode"
    under the ingredient field, lands in grams mode), and the **photo/dictation
    review card** — a per-row ⌗ to replace an ingredient with a scan, or an
    "⌗ Add via barcode" to append one. Since AI-path ingredients are macro-less
    text, a replace/add writes an authoritative line and lights up the existing
    Re-estimate button, whose hint now marks scanned lines as measured so
    Claude only estimates what's left. New: `src/lib/barcodeScan.ts` (zxing-wasm
    wrapper, wasm bundled via Vite `?url` so it's Workbox-precached rather than
    CDN-fetched — verified in the build: precache grew from 27→28 entries,
    2255→3370 KiB), `src/lib/openFoodFacts.ts`, `src/lib/barcodeFood.ts`,
    `src/components/BarcodeScanSheet.tsx`. Also fixed a real bug hit during
    testing: `mergeFoods()` (called by `dedupeFoods()` on every Meals-tab
    mount) was dropping a losing row's `barcode`/`brand` on merge — would have
    silently lost the barcode and re-fetched OFF on the next scan of the same
    product. No schema change — `foods.barcode`/`brand`/`source='off'` were
    ready since F-2. Verified live against the real Open Food Facts API
    (barcode `3017620422003` / Nutella: 539 kcal/100g, correctly landed at
    162 kcal for 30g in the builder and matched macros P1.9/F9.3/C17.3),
    local-barcode-index reuse on a re-scan (confirmed zero network calls),
    the not-found fallback, and both review-card entry points. **Phone-verified
    2026-08-19**, including the live-scan camera decode loop the Browser pane
    can't grant permission for.
    - **Follow-up (2026-08-19, same day):** Immanuel asked how to reuse an
      already-scanned product without rescanning. Added a "search a product
      you've already scanned" field at the top of `BarcodeScanSheet`'s scan
      phase — matches by name against any `foods` row with a `barcode` set,
      picking one skips straight to the existing grams/confirm step with no
      network call. One shared component serves both the builder and the
      review card, so this fixed it in both places at once. Verified live in
      the Browser pane; not yet re-confirmed on the phone specifically for
      this bit.
- ~~Backlog: dictation-vs-photo accuracy discrepancy~~ ✅ resolved 2026-08-15 —
  see "Meal-logging discrepancy vs. Cronometer, root-caused" above. Not a shared
  bug: the tap-builder had a real duplicate-`foods` bug (now auto-merged); the
  remaining photo/dictation gap vs. a branded-product reference is an inherent
  generic-estimate ceiling, not something to fix in the prompt. F-4's barcode
  scanner (this iteration) is the actual way past that ceiling for packaged food.

## How these sessions run
One feature per iteration: build it → verify in-browser → typecheck + build → **commit
and push** (the deploy is how it gets tested) → write the phone checklist above and in
chat → **wait** for the report → fix what came back → next feature. Full version in
`CLAUDE.md` under "Session workflow".

## Exact next step
**Waiting on Immanuel:** reqkey1 (key on the phone), then pickrun1 (Run now on
https://claude.ai/code/routines/trig_01HapqrcRAiQ79YQrqn1iufe). Then check that run's log
(`RemoteTrigger list_runs` / `get_run_log`): clone of both repos, helper, push to `main`. Its
first real job is his request from 4 December. Otherwise the task runs at 13:00 and 19:00.
Also open: share1, phone20, cal1.

Once the task runs, it pushes to `main` by itself: start every local session with
`git pull --ff-only`.

G-17 (2026-12-04, hTA 17): Requests tab — feature requests / bug reports with screenshots,
answered in place by a scheduled Claude pickup (not yet created). Details under Done → G-17.

Earlier: waiting on his phone report for G-16 (phone20) and the 21:00 reminder (cal1). G-15 (phone19) and G-10 (phone13) still
have no direct report.

G-16 (2026-12-04, hTA 16): evening check-in for hours worked + growth practices,
above Sleep on Log; 21:00 banner + calendar-alarm reminder; Work & growth in
Insights. Details under Done → G-16.

Possible follow-ups once there are a few weeks of check-ins:
- The **Patterns** tab doesn't see the check-in yet — `InterpretationTab.tsx` lists
  its tables explicitly and `growth_checkins` isn't among them, so a Patterns run
  won't weigh work hours or practices.
- A lagged view (work hours on day N vs. energy / soreness on N+1…N+3) for the new
  open question.

Explained 2026-12-04 (hTA 17): the laptop's `~/Dropbox/…/health.db` stops at
**2026-11-03** because the **Dropbox desktop app on the Mac was quit on 2026-11-04** and
hasn't run since — the folder is simply stale. It says nothing about phone → Dropbox
sync. hTA 16's real-data check ran on that stale snapshot.

Nothing else is queued.

## Dev hygiene
After a schema change: `rm -rf node_modules/.vite` and, in the browser test tab,
`indexedDB.deleteDatabase('ht-store')` before re-testing. Always run
`npx tsc -b --noEmit && npm run build` before committing. DEV-only `window.__ht`
(`src/lib/devtools.ts`) can seed/wipe/run raw SQL against the live DB for
verification without spending API calls — confirmed stripped from production builds.
