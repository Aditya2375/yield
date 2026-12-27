# Yield

A study planner that spends your hours where they earn marks.

![The term view: a projected mark, the grade ladder, and the first block for today](docs/term.png)

Most study tools give you a list. A list does not tell you which item is worth
the next hour. Yield works out what each topic is worth on the paper, projects
the mark you will walk into the exam with, and places your study time on the
days and topics where it adds the most.

## What it does

- **Describe the paper.** For each course, list the topics, the marks each one
  carries, how well you know it now, and roughly how long it takes you to learn.
- **Get a projection.** Yield adds up, topic by topic, the marks you are likely
  to earn on exam morning, then converts that to a grade and a GPA.
- **Get a plan.** It fills your available hours, half an hour at a time, into
  the days before each paper. Every block shows what it is worth.
- **Change one thing.** Move the hours slider, edit a confidence rating, or move
  an exam date, and the plan and the projection are rebuilt.

The model is deliberately small and visible: knowledge you walked in with fades
over months, knowledge you crammed fades in about ten days, and each hour on a
topic buys less than the one before it. The "How it works" page in the app
explains every step with the live settings attached.

## Running it

There is no build step and no dependencies. Any static server works:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` from the file system will
not work, because the app uses ES modules.

## Tests

```sh
npm test
```

Forty-one tests cover the model (decay, diminishing returns, grade bands,
weighted projections), the planner (capacity, ordering, determinism), and the
import sanitiser.

## Data

Everything lives in this browser's local storage. No account, no server, no
network requests after the page loads. The Data page exports and imports a
single JSON file; every imported field is bounded and coerced before it reaches
the model, and imported text is rendered as text, never as HTML.

## Layout

```
index.html          the shell
css/app.css         all styling, one file
js/model.js         recall, projections, grade bands
js/optimizer.js     the planner
js/store.js         storage and import validation
js/seed.js          the worked example
js/views/           term, plan, course, how-it-works, data
tests/              node:test suites
```

## Built for Cosmo Hacks 2026

Theme: Tech for Student & Community Life. Built inside the event window (19 December 2026 to
18 January 2027).

AI disclosure, as the event rules require: this project was built with the help
of an AI coding assistant (Claude), used for drafting code, reviewing it and
arguing about the model. Every part has been read, tested and can be explained
by the author.

## Licence

MIT OR Apache-2.0, at your choice.
