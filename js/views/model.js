// How the number is made. Plain language, with the live settings attached.

import { h } from '../dom.js';
import { stepper } from './home.js';

export function renderModel({ state, actions }) {
  const settings = state.term.settings;
  const section = h('section', { class: 'prose' });
  section.appendChild(
    h(
      'div',
      { class: 'view-head' },
      h(
        'div',
        {},
        h('p', { class: 'eyebrow' }, 'How it works'),
        h('h1', { class: 'view-title' }, 'The maths, in the open.'),
        h(
          'p',
          { class: 'view-sub' },
          'A projection you cannot inspect is a guess with a decimal point. Here is the whole model.',
        ),
      ),
    ),
  );

  section.appendChild(
    h(
      'div',
      { class: 'prose-body' },
      block('1', 'Recall', [
        'Every topic gets a recall score between 0 and 100%. It starts at your confidence rating: Lost 5%, Shaky 25%, Okay 45%, Solid 65%, Sharp 85%. Those five numbers are the only place your judgement enters the model.',
      ]),
      block('2', 'Study', [
        'An hour on a topic moves recall most of the way toward full marks, and never all the way. The step size comes from “hours to learn”: the hours you say it takes to go from nothing to nearly everything. The fifth hour on a topic buys less than the first, which is why the planner spreads hours instead of dumping them all on one topic.',
      ]),
      block('3', 'Forgetting', [
        'Recall is kept in two places. What you walked in with is durable: it fades over months. Everything a study session adds is fragile: it halves in about the half-life below. That is why the plan leans toward the days just before a paper. An hour early in the term has to survive weeks of loss; the same hour a week before the exam does not.',
        h(
          'div',
          { class: 'inline-control' },
          h('span', { class: 'control-label' }, 'Memory half-life'),
          stepper({
            value: settings.halfLifeDays,
            step: 1,
            min: 2,
            max: 60,
            label: 'Memory half-life in days',
            focusKey: 'half-life',
            onChange: (value) => actions.commit((t) => { t.settings.halfLifeDays = value; }),
          }),
          h('span', { class: 'control-note' }, 'days for new material. Lower means it fades faster.'),
        ),
      ]),
      block('4', 'The planner', [
        'It works in half-hour units. At each step it asks every topic, on every free day before that topic’s paper, one question: what would this half hour add to the projected total? It takes the best answer, then asks again. It stops when the next half hour adds almost nothing, when the day is full, or when the last paper is written. A short second pass tries to move each block to a better day and keeps only moves that raise the total.',
        'The number beside a block is what that block is worth to its course projection, in points, measured with the rest of the plan in place. It is the value of not skipping it, so the numbers on a page of blocks do not simply add up to the gain on the term view: the same hour buys less once the hours around it exist.',,
        h(
          'div',
          { class: 'inline-control' },
          h('span', { class: 'control-label' }, 'Subjects a day'),
          stepper({
            value: settings.maxBlocksPerDay,
            step: 1,
            min: 1,
            max: 8,
            label: 'Subjects a day',
            focusKey: 'subjects-a-day',
            onChange: (value) => actions.commit((t) => { t.settings.maxBlocksPerDay = Math.round(value); }),
          }),
        ),
      ]),
      block('5', 'The projection', [
        'For each course: add up, over its topics, the marks the topic carries multiplied by the recall you are expected to have on exam morning, then divide by the total marks. The term figure is the credit-weighted average of the courses, and the GPA uses the grade bands in the table below.',
      ]),
    ),
  );

  section.appendChild(
    h(
      'div',
      { class: 'section-head' },
      h('p', { class: 'eyebrow' }, 'Grade bands'),
      h('p', { class: 'section-note' }, 'Ten-point scale, as used by most Indian universities'),
    ),
  );
  section.appendChild(
    h(
      'div',
      { class: 'bands' },
      [
        ['O', '90 and above', '10'],
        ['A+', '80 to 89', '9'],
        ['A', '70 to 79', '8'],
        ['B+', '60 to 69', '7'],
        ['B', '50 to 59', '6'],
        ['C', '40 to 49', '5'],
        ['P', '35 to 39', '4'],
        ['F', 'below 35', '0'],
      ].map(([grade, range, points]) =>
        h('div', { class: 'band' }, h('span', { class: 'band-grade' }, grade), h('span', { class: 'band-range' }, range), h('span', { class: 'band-points' }, `${points} points`)),
      ),
    ),
  );

  section.appendChild(
    h(
      'div',
      { class: 'limits' },
      h('p', { class: 'eyebrow' }, 'What it cannot know'),
      h('ul', {},
        h('li', {}, 'How well you actually know a topic. The confidence rating is your word against the paper.'),
        h('li', {}, 'Whether the paper is easy, hard, or badly set. Every topic is treated as fairly marked.'),
        h('li', {}, 'How fast you read, how many hours you really get, and whether you keep the plan. The projection assumes the plan is kept.'),
        h('li', {}, 'Marks you can already bank from internals, quizzes and labs. Enter the paper only, or add a separate course for coursework.'),
      ),
      h('p', { class: 'fineprint' }, 'Treat the number as a direction and a size, not a promise. The plan it produces is the useful part.'),
    ),
  );

  return section;
}

function block(number, title, paragraphs) {
  return h(
    'article',
    { class: 'prose-block' },
    h('span', { class: 'prose-number' }, number),
    h('h2', { class: 'prose-title' }, title),
    paragraphs.map((p) => (typeof p === 'string' ? h('p', {}, p) : p)),
  );
}
