# Yield — build notes

Working state as of 26 Dec 2026, first build session.

## The idea

A study planner that spends your hours where they earn marks. You describe the
paper (topics, marks each carries, how well you know each one, hours to learn),
and Yield projects the mark you will walk into the exam with, then places every
half-hour of study where it adds the most.

Differentiator to build next: past-paper weighting. Paste a few previous papers,
the app matches questions to topics and sets the marks weights from evidence
instead of vibes. That is the feature the demo hangs on.

## What exists

- `index.html`, `css/app.css`, `js/*` — no dependencies, no build step, ES modules.
- `js/model.js` — durable/fragile recall model, projections, grade bands.
- `js/optimizer.js` — greedy marginal allocator plus an improvement pass.
- `js/store.js` — localStorage, sanitising import, bounded fields.
- `js/views/*` — term, plan, course, model, data.
- `tests/` — 28 tests, `node --test "tests/*.test.js"`, all passing.
- Seeded example: 4 courses, 27 topics, exams in 9/12/15/18 days.

## Numbers on the example

Projected 77.4% (A, GPA 8.21) against 40.1% doing nothing, on 66 hours of planned
study across 18 days.

## Next

1. Design pass: it works and reads cleanly, but it is not yet flagship. Needs a
   stronger spine (term rail), finer typography, motion with weight, and a
   distinctive hero moment.
2. Past-paper module: paste text, split questions, match to topics by keywords,
   show frequency and marks, let the user correct matches, feed weights.
3. Completion tracking: tick a block done, recompute, show drift from plan.
4. Critic and attacker passes; then a second, independent completeness critic.
5. PWA (offline), README, screenshots, live link.
6. Publish: public repo `yield` on Aditya2375, MIT OR Apache-2.0, GitHub Pages.
7. Demo video (2–3 min, "College division" at the start), Devpost write-up,
   workshop takeaways (7 × 3 bonus points).
