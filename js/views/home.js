// Term overview: the projection, the next hour, and the course ledger.

import { h } from '../dom.js';
import { countdown, hours as fmtHours, pct, marks, shortDate, addDays, clamp } from '../format.js';
import { nextAction } from '../optimizer.js';
import { gradeFor } from '../model.js';

export function renderHome({ state, actions, today }) {
  const { term, projection, plan } = state;
  const next = nextAction(term, plan.blocks, today);
  const courseById = new Map(term.courses.map((c) => [c.id, c]));
  const first = projection.courses
    .filter((c) => c.examDay >= 0)
    .sort((a, b) => a.examDay - b.examDay)[0];

  const section = h('section', { class: 'home' });

  section.appendChild(hero({ state, projection, first, actions }));
  if (next && courseById.has(next.courseId)) {
    section.appendChild(tonight({ next, course: courseById.get(next.courseId), actions, today }));
  }
  section.appendChild(ledger({ projection, actions, today }));

  section.appendChild(
    h(
      'p',
      { class: 'fineprint' },
      `Projection assumes you keep the ${fmtHours(plan.blocks.reduce((s, b) => s + b.hours, 0))} of study in the plan and sit the paper with what is in your head that morning. It is an estimate, not a promise. `,
      h('a', { href: '#/model' }, 'How the number is made'),
      '.',
    ),
  );

  return section;
}

function hero({ state, projection, first, actions }) {
  const { term, plan } = state;
  const settings = term.settings;
  const delta = projection.percent - projection.baselinePercent;
  const grade = gradeOf(projection.percent);

  return h(
    'section',
    { class: 'hero' },
    h(
      'div',
      { class: 'hero-head' },
      h(
        'div',
        { class: 'hero-eyebrow' },
        h('span', { class: 'eyebrow' }, 'Term projection'),
        h('span', { class: 'hero-eyebrow-sep' }, '·'),
        h('span', { class: 'hero-eyebrow-text' }, `${term.courses.length} courses, ${countTopics(term)} topics`),
        first ? h('span', { class: 'hero-eyebrow-sep' }, '·') : null,
        first
          ? h(
              'span',
              { class: 'hero-eyebrow-text' },
              `first paper ${shortDate(first.examDate)}, ${countdown(first.examDay)}`,
            )
          : null,
      ),
      h(
        'div',
        { class: 'hero-score' },
        h(
          'p',
          { class: 'hero-number' },
          h('span', { class: 'hero-number-value', 'data-count': projection.percent.toFixed(1) }, projection.percent.toFixed(1)),
          h('span', { class: 'hero-number-unit' }, '%'),
        ),
        h(
          'div',
          { class: `stamp stamp-${grade.tone}`, title: `Projected grade ${grade.grade}` },
          h('span', { class: 'stamp-grade' }, grade.grade),
          h('span', { class: 'stamp-label' }, 'projected'),
        ),
      ),
    ),
    h(
      'p',
      { class: 'hero-line' },
      delta > 0.05
        ? h('span', {}, h('b', {}, `${marks(delta)} marks`), ' above where the term sits today. ')
        : h('span', {}, 'The plan adds nothing yet. '),
      h('span', { class: 'muted' }, `Doing nothing: ${pct(projection.baselinePercent)}. `),
      h('span', { class: 'muted' }, `GPA ${projection.gpa.toFixed(2)} against ${projection.baselineGpa.toFixed(2)}.`),
    ),
    meter({ projection }),
    h(
      'div',
      { class: 'hero-controls' },
      h(
        'div',
        { class: 'control' },
        h('span', { class: 'control-label' }, 'Weekday hours'),
        stepper({
          value: settings.weekdayHours,
          step: 0.5,
          min: 0.5,
          max: 10,
          onChange: (value) => actions.commit((t) => { t.settings.weekdayHours = value; }),
        }),
      ),
      h(
        'div',
        { class: 'control' },
        h('span', { class: 'control-label' }, 'Weekend hours'),
        stepper({
          value: settings.weekendHours,
          step: 0.5,
          min: 0.5,
          max: 12,
          onChange: (value) => actions.commit((t) => { t.settings.weekendHours = value; }),
        }),
      ),
      h(
        'p',
        { class: 'control-note' },
        `${fmtHours(plan.blocks.reduce((s, b) => s + b.hours, 0))} scheduled across ${plan.horizon} days.`,
      ),
    ),
  );
}

function meter({ projection }) {
  const value = clamp(projection.percent, 0, 100);
  const base = clamp(projection.baselinePercent, 0, 100);
  return h(
    'div',
    { class: 'meter', role: 'img', 'aria-label': `Projected ${pct(projection.percent)}, baseline ${pct(projection.baselinePercent)}` },
    h('div', { class: 'meter-track' },
      h('div', { class: 'meter-fill', style: { width: `${value}%` } }),
      h('div', { class: 'meter-base', style: { left: `${base}%` } }),
    ),
    h(
      'div',
      { class: 'meter-scale' },
      [0, 25, 50, 75, 100].map((tick) => h('span', { class: `meter-tick${tick === 0 ? ' is-first' : ''}` }, `${tick}`)),
    ),
  );
}

function tonight({ next, course, actions, today }) {
  const topic = course.topics.find((t) => t.id === next.topicId);
  return h(
    'section',
    { class: 'tonight' },
    h('p', { class: 'eyebrow' }, 'Best next hour'),
    h(
      'div',
      { class: 'tonight-body' },
      h(
        'div',
        { class: 'tonight-main' },
        h('p', { class: 'tonight-course' }, `${course.code} · ${course.name}`),
        h('h2', { class: 'tonight-topic' }, topic ? topic.name : 'Next topic'),
        h(
          'p',
          { class: 'tonight-why' },
          `Worth about ${marks(next.gain)} marks in ${course.code} for one hour now. `,
          `Paper in ${countdown(next.examDay)}.`,
        ),
      ),
      h(
        'div',
        { class: 'tonight-actions' },
        h(
          'a',
          { class: 'button button-primary', href: `#/course/${encodeURIComponent(course.id)}` },
          'Open course',
        ),
        h(
          'a',
          { class: 'button button-quiet', href: '#/plan' },
          'See the plan',
        ),
      ),
    ),
  );
}

function ledger({ projection, actions, today }) {
  const rows = projection.courses
    .slice()
    .sort((a, b) => a.examDay - b.examDay)
    .map((course) => courseRow(course, actions));
  return h(
    'section',
    { class: 'ledger' },
    h(
      'div',
      { class: 'section-head' },
      h('p', { class: 'eyebrow' }, 'Courses'),
      h('p', { class: 'section-note' }, 'Sorted by exam date'),
    ),
    h('div', { class: 'ledger-head', 'aria-hidden': 'true' },
      h('span', {}, 'Course'),
      h('span', {}, 'Exam'),
      h('span', {}, 'Projected'),
      h('span', {}, 'Grade'),
      h('span', {}, 'Plan'),
    ),
    h('div', { class: 'ledger-body' }, rows),
  );
}

function courseRow(course, actions) {
  const delta = course.percent - course.baseline;
  const topicCount = course.topics.length;
  return h(
    'a',
    { class: 'ledger-row', href: `#/course/${encodeURIComponent(course.id)}` },
    h(
      'span',
      { class: 'cell-course' },
      h('span', { class: 'course-code' }, course.code),
      h('span', { class: 'course-name' }, course.name),
      h('span', { class: 'course-meta' }, `${course.credits} credits · ${topicCount} topics`),
    ),
    h(
      'span',
      { class: 'cell-exam' },
      h('span', { class: 'exam-date' }, shortDate(course.examDate)),
      h('span', { class: 'exam-when' }, countdown(course.examDay)),
    ),
    h(
      'span',
      { class: 'cell-score' },
      h('span', { class: 'score-value' }, pct(course.percent)),
      h(
        'span',
        { class: 'score-bar' },
        h('span', { class: 'score-bar-fill', style: { width: `${clamp(course.percent, 0, 100)}%` } }),
        h('span', { class: 'score-bar-base', style: { left: `${clamp(course.baseline, 0, 100)}%` } }),
      ),
    ),
    h('span', { class: 'cell-grade' }, h('span', { class: 'grade-chip' }, course.grade)),
    h(
      'span',
      { class: 'cell-plan' },
      h('span', { class: 'plan-gain' }, delta > 0.05 ? `${marks(delta)} marks` : 'no change'),
      h('span', { class: 'plan-hours' }, `${fmtHours(course.hours)} of study`),
    ),
  );
}

export function stepper({ value, step, min, max, onChange, label }) {
  const input = h('input', {
    class: 'stepper-input',
    type: 'number',
    inputmode: 'decimal',
    value: String(value),
    min: String(min),
    max: String(max),
    step: String(step),
    'aria-label': label || 'Hours',
  });
  const apply = (next) => {
    const clamped = clamp(Math.round(next / step) * step, min, max);
    input.value = String(clamped);
    onChange(clamped);
  };
  input.addEventListener('change', () => {
    const parsed = Number.parseFloat(input.value);
    apply(Number.isFinite(parsed) ? parsed : value);
  });
  return h(
    'span',
    { class: 'stepper' },
    h('button', { class: 'stepper-btn', type: 'button', 'aria-label': 'Less', onClick: () => apply(Number(input.value) - step) }, '−'),
    input,
    h('span', { class: 'stepper-unit' }, 'h'),
    h('button', { class: 'stepper-btn', type: 'button', 'aria-label': 'More', onClick: () => apply(Number(input.value) + step) }, '+'),
  );
}

function gradeOf(percent) {
  const band = gradeFor(percent);
  const tone = band.grade === 'F' ? 'risk' : band.grade === 'C' || band.grade === 'P' ? 'warn' : 'good';
  return { grade: band.grade, tone };
}

function countTopics(term) {
  return term.courses.reduce((sum, c) => sum + c.topics.length, 0);
}
