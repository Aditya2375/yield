# Cosmo Hacks submission

Paste-ready text for the Devpost form. The internal notes are at the bottom and
are not part of the submission.

## Fields

**Project name:** Yield

**Tagline:** Spend your hours where they earn marks.

**Built with:** JavaScript, HTML, CSS, Node test runner

**Links**

- Live app: https://aditya2375.github.io/yield/
- Video: https://aditya2375.github.io/yield/docs/yield-demo.mp4
- Code: https://github.com/Aditya2375/yield

---

## Inspiration

Every semester ends the same way. Four papers, three weeks, and a plan that lives
in your head: revise everything, panic in the last week, then find out you spent
your best hours on the paper that mattered least.

A to-do list does not fix that. The hard question is not what to study. It is
which hour is worth the most right now, given what is already in your head and
how close the paper is. I wanted a tool that answered that question with
arithmetic instead of guilt.

## What it does

You describe the paper: the topics, the marks each one carries, how well you know
it today, and roughly how long it takes you to learn it. Yield does three things
with that.

It projects the mark you will walk into the exam with, per course and for the
term, and shows it next to where you would land if you did nothing. In the worked
example that is 78.3% against 43.5%, a projected GPA of 8.21 against 4.50.

It places every half hour of your available study time on a specific day and
topic, in the order that adds the most marks. Each block shows what it is worth
and what happens to the projection when you mark it done.

It keeps the arithmetic honest. Knowledge you walked in with fades over months.
Knowledge you crammed fades in about ten days. Each hour on a topic buys less than
the one before it. That is why the plan leans toward the days just before a paper,
and why it spreads hours across topics instead of dumping them all on one.

Everything stays in the browser. No account, no server, no upload. The term is a
JSON file you can download and carry to another machine.

## How I built it

Plain HTML, CSS and ES modules. No framework, no build step, no dependencies. It
loads from a static host and keeps working offline after the first visit.

The model and the planner are pure functions. The planner allocates half-hour
units greedily by marginal marks under constraints: hours per day, subjects per
day, hours per topic per day, and nothing scheduled after that topic's paper. A
second pass tries to move each block to a better day and keeps only the moves that
raise the total, so the plan is deterministic and testable.

Forty-one tests cover the model (decay, diminishing returns, grade bands,
credit-weighted projections), the planner (capacity, ordering, determinism), and
the import path, including a set of hostile files. The Data page coerces and
bounds every imported field, and imported text is rendered as text, never as HTML.

The "How it works" page is part of the product, not documentation: it shows the
live settings and the actual numbers behind the projection, so the plan can be
argued with instead of trusted.

## Challenges

Making a projection explainable was harder than making it accurate. A number that
comes out of a decay model invites suspicion, so every step is visible in the app
with the current settings attached.

Keeping the plan stable was the second problem. Marking a block done changes the
remaining hours, and a naive replan throws the whole week away. It now keeps the
past fixed and re-forms only what is left.

Testing found the rest: dates rolled over wrongly at a month boundary; the planner
froze for six seconds on a large term before the budget changed, and now finishes
in about a third of a second; a count-up animation showed 0% on first paint; topic
names truncated mid-word on a phone.

## Accomplishments

The number beside a block is honest about what it is: the points that block adds
to its course projection, measured with the rest of the plan in place. It is the
value of not skipping it, and the app says so, because those numbers do not simply
add up to the term figure. That restraint is the reason to trust the projection
more than a spreadsheet someone colour-coded once.

It also stays small: no dependencies, no build step, one CSS file, and it runs
offline.

## What I learned

A study planner is an optimisation problem with a memory model attached, and the
memory model is where all the honesty lives. Getting the fade curves and the
diminishing returns roughly right mattered more than any scheduling cleverness.
Greedy allocation with a repair pass was enough; a heavier solver would have been
harder to explain and no better on a term this size.

## What's next

Weight the topics from past papers instead of by hand: paste a few previous
question papers, match questions to topics, and set the marks from evidence. Then
a study log that notices when the plan is drifting and re-plans around what
actually happened.

---

## Internal notes (not for the form)

- **Division and country:** Aditya sets these. Do not touch them.
- **The opening line of the video:** his to say if he wants. The current cut has
  the division on the title card and no voiceover, so it stands without him.
- **Test count:** 41, verified with `node --test 'tests/*.test.js'`.
- **Repo:** public, MIT OR Apache-2.0, every commit authored as Aditya Kulkarni.
