# Cosmo Hacks submission — working draft

Everything here is a draft to be checked before it goes anywhere.

## Devpost fields

**Project name:** Yield

**Tagline:** Spend your hours where they earn marks.

**Built with:** JavaScript, HTML, CSS, Node test runner. No frameworks, no
backend, no third-party services.

**Division:** College/University (his to set, along with country)

**Live demo:** https://aditya2375.github.io/yield/  
**Demo video:** https://aditya2375.github.io/yield/docs/yield-demo.mp4 (2:06, 1280x720, captioned, no voiceover)

**Repo:** https://github.com/Aditya2375/yield (once published)

## The story (Devpost body)

### The problem

Every semester ends the same way. Four papers, three weeks, and a vague plan
that lives in your head: revise everything, panic in the last week, then find
out you spent the most hours on the paper that mattered least.

A to-do list does not fix this. The hard question is not what to study. It is
which hour is worth the most, right now, given what is already in your head and
how close the paper is.

### What Yield does

You describe the paper: the topics, the marks each one carries, how well you
know it today, and roughly how long it takes you to learn. Yield does three
things with that.

It projects the mark you will walk into the exam with, per course and for the
term, and shows it against where you would land doing nothing.

It places every half hour of your available study time on a specific day and
topic, in the order that adds the most marks. Every block shows what it is
worth.

It keeps the arithmetic honest. Knowledge you walked in with fades over months.
Knowledge you crammed fades in about ten days. Each hour on a topic buys less
than the one before it. That is why the plan leans toward the days just before a
paper, and why it spreads hours instead of dumping them on one topic.

### How it was built

Plain HTML, CSS and ES modules. No framework, no build step, no dependencies. It
loads from a static host and works offline after the first visit.

The model and the planner are pure functions in `js/model.js` and
`js/optimizer.js`. The planner allocates half-hour units greedily by marginal
marks, under constraints: hours per day, subjects per day, hours per topic per
day, and nothing scheduled after that topic's paper. A second pass tries to move
each block to a better day and keeps only the moves that raise the total.

Forty tests cover the model, the planner and the import path: decay, diminishing
returns, grade bands, credit-weighted projections, day capacity, determinism, and
a set of hostile import files.

Everything stays in the browser. No account, no server, no upload. The term is a
JSON file you can download and carry.

### What I would build next

Weight the topics from past papers instead of by hand: paste a few previous
question papers, match questions to topics, and set the marks from evidence. Then
a study log that notices when the plan is drifting and re-plans around what
actually happened.

## Video script (2:20 target)

0:00 "Hi, I'm Aditya, and this is Yield. I'm entering the College division."
0:08 The problem, in numbers: four papers, eighteen days, about sixty hours of
study, and no idea which hour is worth the most.
0:25 The idea: every topic carries marks, every hour buys some of them, and the
buying gets worse the earlier you spend it.
0:45 Term view: projected mark, the grade ladder, what doing nothing looks like,
and the first block for today.
1:10 Press Done on a block: the mark moves, the plan re-forms around what is
left.
1:30 Course view: the paper broken into topics, marks, where you are, hours to
learn. Change one confidence rating and watch the projection move.
1:55 Plan view: eighteen days, the paper marked where it falls, and the reason
the hours bunch toward the exam.
2:15 Local-first, no account, export a file. Close on the projection.
