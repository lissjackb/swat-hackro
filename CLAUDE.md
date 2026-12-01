@AGENTS.md

# Hackro: guide for AI coding tools

Hackro plans a Swarthmore student's dining hall meals from the day's real menu and their macro goals, then tracks what they ate. Next.js 16 (App Router), React 19, TypeScript, Prisma with SQLite. See README.md for setup, the API route list and the layout. The original hackathon scope and schedule are archived in `docs/HACKATHON_PLAN.md`.

## Where things live
- `src/lib/planner/`: the day planner (targets, restrictions, menu items, plan). Pure TypeScript with no React, Next, Prisma or browser imports, because the API routes and the React store both import it. Design and tests: `docs/PLANNER_SPEC.md`.
- `src/app/api/`: route handlers. `src/lib/claude.ts`: Claude model routing. `src/lib/usda.ts`: nutrition lookup. `src/lib/whoop.ts`: Whoop OAuth.
- `src/components/hackro/` and `src/lib/hackro/`: the React UI, a port of `docs/mockup/hackro-mockup.html` (rules in `docs/PORT_PLAN.md`). The mockup is the reference for layout, copy and planner behavior.
- `scripts/`: scrape, enrich, seed, and the planner tests.

## Rules to keep
- **Allergens are a hard filter in code.** Items tagged with any of the user's allergens are removed before the planner runs (`conflict()` in `src/lib/planner/restrictions.ts`). Fail closed: an item with no allergen data is excluded for any user with an allergy. Never rely on the planner's scoring or a prompt to avoid an allergen. Flex meals and manual logs may include anything, with a warning. The plate card always shows the cross-contact notice.
- **The model never generates nutrition numbers.** Macros, targets and totals come from the database, the formula or the planner and are passed into prompts. Claude only writes text.
- **Every Claude call has a canned fallback** (no key, error, or more than ~8 s). Route by task in `callClaude(task, input)`: Sonnet (`CLAUDE_MODEL_PLAN`) for plan building, Haiku (`CLAUDE_MODEL_FAST`) for everything else. Log model, tokens and latency.
- **Plan guardrails live in code:** calories never below BMR or the 1200/1500 kcal floor, goal plus Whoop adjustment capped at +500 kcal over maintenance, protein in a g/kg range per goal. Clamp out-of-range model output; never block the user.
- **Whoop mock mode is the default** so the app never depends on a live token.
- **Tone:** frame around fueling performance and hitting goals. No "good/bad food" language. The UI says "flex meal", not "cheat meal". No medical or medication advice.

## Checks
- After changing `src/lib/planner/`, `src/lib/targets.ts` or menu filtering, run `npx tsx scripts/test-planner.ts` and `npx tsx scripts/test-solver.ts`. The allergy checks must pass. The mockup parity checks need the hackathon's enriched database (see README).
- `npm run typecheck` and `npm run build` should pass before committing.
- Never commit `.env*` (except `.env.example`) or `*.db`. Secrets go in `.env.local`.
- Pull before pushing, and never force-push.
- Log meaningful AI-assisted work in `docs/AI_LOG.md`: `time | who | tool/model | what it did | how we checked it`.
