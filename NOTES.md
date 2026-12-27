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

## Done since the first build

- Design pass: grade ladder, first-block card, intro standfirst, count-up,
  reduced-motion, `?still` capture mode.
- Attacker round part one: calendar-rollover dates rejected; planner time budget
  (6.1 s freeze at maximum import size, now 307 ms); markup never rendered as
  HTML (static guard test); storage failures surfaced to the user; focus kept
  across saves (verified in a browser harness).
- Completion tracking: "Done" on a block logs the hours into the topic's offset,
  so the projection moves and the plan re-forms.
- Add and remove courses, rename the term, 1240px topic-table layout.
- Offline shell (service worker, skipped on localhost), README with screenshots,
  `docs/term.png` and `docs/plan.png`, `SUBMISSION.md` draft with the Devpost
  body and the video beats.
- 40 tests green.

## Next

1. Publish: device flow, create `Aditya2375/yield`, push, enable Pages, verify the
   live URL. Blocked once on a device approval; the first code expired unused, so
   start a fresh one and ask main immediately.
2. Demo video: `tools/record-demo.py` drives Chrome over CDP and assembles frames
   with ffmpeg. A steady `Page.captureScreenshot` thread now yields ~8 fps and a
   real clip; screencast alone stalled on a static page. Script the full demo
   (term, plan, course, Done), then record the voiceover.
   Note: the planner's time budget is wall-clock, so under heavy CPU load (the
   recorder competes for the main thread) the plan comes back thin. Raised to
   600 ms; a work-based budget would be sturdier.
3. Devpost write-up from `SUBMISSION.md`, workshop takeaways last.
4. Past-paper weighting only if the base is clean and there is room.

## Next (from the video run, 27 Dec 15:45)

Video is done and live: https://aditya2375.github.io/yield/docs/yield-demo.mp4 (2:06,
captioned, no voiceover, division on the title card). Commits beb25bc and 5c5ff7e.

What is left, in order:

1. Devpost write-up. The body is drafted in SUBMISSION.md and is now consistent
   (41 tests, repo link, sixty-four hours). Turn it into paste-ready text: strip
   the draft note at the top and the "his to set" note from the division line,
   keep division and country untouched for him. Check every claim against the
   live site before it goes in.
2. Seven workshop takeaways, last and least valuable.
