# Hackro

A web app that plans a Swarthmore student's dining hall meals from the day's real menu and their macro goals, then tracks what they ate.

Built at the Tri-Co Hackathon (Nov 2026). [PLACEMENT, e.g. 2nd place].

## Team

- **Jack Liss**: back end. Menu scraper, USDA nutrition pipeline, Prisma/SQLite data model, API routes, day planner, Claude and Whoop integrations.
- **Harlan**: front end. React UI in the Next.js app.
- **Griffy**: presentation, strategy, and demo video.

<img src="docs/demo.gif" alt="Hackro demo: building a day plan from the Dining Center menu, logging breakfast, and marking lunch as a flex meal" width="360">

## How it works

**Menu data.** The Swarthmore Dining Center page (`dash.swarthmore.edu/menu/dining-center/`) is a Gatsby app that loads its menu client-side, so the HTML has no menu items in it. Watching the page's network traffic showed a GraphQL endpoint (`cbordnetmenufeed`). `scripts/scrape.ts` queries it directly for the next seven days, parses each meal's HTML description into stations and items with Cheerio, and splits the inline `::label::` tags into dietary labels (vegan, halal, ...) and allergens (milk, peanut, ...). If the feed fails, it loads `data/menu-snapshot.json` instead.

**Nutrition.** The feed has no per-item nutrition. `src/lib/usda.ts` searches USDA FoodData Central by dish name, prefers Foundation and SR Legacy entries over branded foods, and reads calories, protein, carbs and fat per 100 g. When an entry has macros but no energy value, calories are derived from the macros (4/4/9). `scripts/enrich.ts` writes these values into the database as part of the seed.

**Targets.** Daily calories use the Mifflin-St Jeor BMR times an activity factor, then a goal adjustment (cut, maintain, build, perform). Calories never go below max(BMR, 1200/1500 kcal). Protein is set in g/kg per goal, fat at 27% of calories, and carbs fill the remainder. The formula lives in `src/lib/planner/targets.ts` and the UI shows each step.

**Day planner.** `src/lib/planner/` is plain TypeScript with no React, Next or Prisma imports, so the API routes and the React store run the same code and the server's numbers always match the screen. For each meal it ranks plate templates from the items on the menu, then adjusts portions in real serving steps to land the day on the calorie and protein targets. After a meal is logged or marked as a flex meal, it re-plans the rest of the day around what was actually eaten.

**Allergens.** Restrictions are applied as a hard filter (`conflict()` in `src/lib/planner/restrictions.ts`) before any item becomes a candidate, so a filtered item can't be recommended, swapped in or described by Claude. The filter fails closed: an item with no allergen data is excluded for any user with at least one allergy. `scripts/test-planner.ts` checks that a peanut-allergy profile never gets a peanut-tagged or unlabeled item in any plate, alternative or swap.

**Claude.** `src/lib/claude.ts` routes each task to a model in code: Sonnet for building a goal plan, Haiku for plan edits, "why this plate" notes and daily or weekly summaries. Model IDs come from env vars. Every number in a prompt comes from the database, the formula or the planner; the model only writes text. Each call has a canned fallback built from the same numbers, used when there is no API key, the call errors, or it takes longer than 8 seconds. Model, token counts and latency are logged per call.

**Whoop.** `GET /api/whoop` returns a seeded recovery and strain row by default (mock mode), so the app never depends on a live OAuth token. With `mock=false` it pulls real data for an account connected through `/api/whoop/connect`. High strain adds carb-leaning calories and red recovery raises protein, with the goal and Whoop adjustments together capped at +500 kcal over maintenance.

## Stack

Next.js 16 (App Router), React 19, TypeScript, Prisma with SQLite, Anthropic SDK, Cheerio, Tailwind CSS.

## Setup

Requires Node.js 20 or later.

```bash
npm install
cp .env.example .env.local
npm run db:push
npm run seed
npm run dev
```

Then open http://localhost:3000.

Every key in `.env.example` is optional:

- Without `ANTHROPIC_API_KEY`, all Claude text uses the template fallbacks.
- Without `USDA_API_KEY`, nutrition lookups use USDA's rate-limited `DEMO_KEY`.
- Without `WHOOP_*`, the app runs in mock Whoop mode.

`npm run seed` needs no keys and doesn't need the network. If the live dining feed can't be reached, the scraper loads `data/menu-snapshot.json`. Failed USDA lookups are logged and skipped. Set `SCRAPE_SOURCE=snapshot` to skip the live feed on purpose.

The demo is pinned to the hackathon weekend (Nov 14–15, 2026), whose menus are built into the planner. A fresh database has no menu rows for those dates, so the planner uses the built-in menus and the week view starts empty. The planner parity checks in `scripts/test-planner.ts` compare against fixtures captured from the hackathon's enriched database, so they report mismatches on a fresh database. The allergy and Whoop checks run either way.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate Next route types, then `tsc --noEmit` |
| `npm run db:push` | Create or sync `prisma/dev.db` from the schema and generate the Prisma client |
| `npm run db:studio` | Browse the database in Prisma Studio |
| `npm run scrape` | Load the next seven days of menus into the database (live feed, snapshot fallback) |
| `npm run enrich` | Fill macros for the demo dates from USDA FoodData Central |
| `npm run seed` | `scrape`, then `enrich`, then create the demo profile, mock Whoop day and week history |
| `npx tsx scripts/test-planner.ts` | Planner tests: mockup parity, Whoop rule, allergy hard constraints |
| `npx tsx scripts/test-solver.ts` | Planner pass criteria: calorie and protein accuracy, restriction violations, runtime |

## API routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/profile` | POST, GET | Create a profile from onboarding answers; read one by id |
| `/api/targets` | POST | Profile (and optional Whoop snapshot) to daily and per-meal targets |
| `/api/menu` | GET | Menu items for a date and meal |
| `/api/nutrition` | GET | USDA lookup by `?name=`, or enrich a stored day by `?date=` |
| `/api/plan` | POST | Whole-day plan for a profile, including logged meals, swaps and flex meals |
| `/api/log` | POST, GET | Log a menu or custom entry; get a day's entries and totals |
| `/api/progress` | GET | Eaten vs. target for a day, plus a trailing week |
| `/api/ai` | POST | Claude text (plate note, daily summary, weekly report, goal plan) with fallback |
| `/api/whoop` | GET | Today's recovery and strain (mock by default, live with `mock=false`) |
| `/api/whoop/connect` | GET | Start the Whoop OAuth flow |
| `/api/whoop/callback` | GET | Whoop OAuth redirect target; stores tokens |

## Layout

```
data/menu-snapshot.json   fallback menu captured from the live feed
prisma/schema.prisma      Profile, MenuItem, LogEntry, WhoopDay, WhoopToken
scripts/
  scrape.ts               dining GraphQL feed -> SQLite (snapshot fallback)
  enrich.ts               USDA macros for the demo dates
  seed.ts                 demo profile, mock Whoop day, week history
  test-planner.ts         parity, Whoop and allergy tests
  test-solver.ts          planner accuracy and restriction checks
tests/fixtures/           planner outputs captured from the mockup
src/
  app/
    page.tsx              single-page app entry
    api/                  route handlers (see table above)
  components/hackro/      UI primitives, charts, and one file per screen
  lib/
    planner/              shared day planner (targets, restrictions, items, plan)
    hackro/               client store, API bridge, Claude text hook
    claude.ts             task-based model routing with fallbacks
    usda.ts               FoodData Central lookup
    whoop.ts              Whoop OAuth and data fetch
    targets.ts            computeTargets wrapper used by API routes
    progress.ts           eaten vs. target math
    menu.ts               DB row -> menu DTO
    db.ts                 Prisma client
    date.ts, types.ts     shared helpers and types
docs/
  mockup/                 the single-file HTML mockup the React UI was ported from
  PLANNER_SPEC.md         planner design and test plan
  PORT_PLAN.md            mockup-to-React port rules
  DESIGN_DECISIONS.md     model routing and cost notes
  HACKATHON_PLAN.md       original scope, schedule and cut order
  AI_LOG.md               record of AI-assisted work and how it was checked
```
