// Term overview: the projection, the next hour, and the course ledger.

import { h } from '../dom.js';
import { countdown, hours as fmtHours, pct, marks, shortDate, addDays, clamp } from '../format.js';

import { BANDS, blockContribution, gradeFor } from '../model.js';

export function renderHome({ state, actions, today }) {
  const { term, projection, plan } = state;
  const courseById = new Map(term.courses.map((c) => [c.id, c]));
  const start = startBlock({ state, today });
  const first = projection.courses
    .filter((c) => c.examDay >= 0)
    .sort((a, b) => a.examDay - b.examDay)[0];

  const section = h('section', { class: 'home' });

  section.appendChild(hero({ state, projection, first, actions, today }));
  if (start && courseById.has(start.courseId)) {
    section.appendChild(
      tonight({
        start,
        course: courseById.get(start.courseId),
        projected: projection.courses.find((c) => c.id === start.courseId),
        actions,
      }),
    );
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

function hero({ state, projection, first, actions, today }) {
  const { term, plan } = state;
  const settings = term.settings;
  const delta = projection.percent - projection.baselinePercent;
  const grade = gradeOf(projection.percent);

  return h(
    'section',
    { class: 'hero' },
    h(
      'p',
      { class: 'hero-intro' },
      'Yield works out what each topic is worth on the paper, then places your study hours where they add the most marks.',
    ),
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
    ladder({ projection }),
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
          focusKey: 'weekday-hours',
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
          focusKey: 'weekend-hours',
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

function ladder({ projection }) {
  const bands = [...BANDS].sort((a, b) => a.min - b.min);
  const value = clamp(projection.percent, 0, 100);
  const base = clamp(projection.baselinePercent, 0, 100);
  const active = gradeFor(projection.percent).grade;
  return h(
    'div',
    { class: 'ladder', role: 'img', 'aria-label': `Projected ${pct(projection.percent)} (${active}); today's standing ${pct(projection.baselinePercent)}` },
    h(
      'div',
      { class: 'ladder-bands' },
      bands.map((band, index) => {
        const next = bands[index + 1];
        const width = (next ? next.min : 100) - band.min;
        return h(
          'span',
          {
            class: `ladder-band${band.grade === active ? ' is-active' : ''}`,
            style: { width: `${width}%` },
          },
          width >= 9 ? h('span', { class: 'ladder-band-label' }, band.grade) : null,
        );
      }),
    ),
    h('span', { class: 'ladder-marker', style: { left: `${value}%` } },
      h('span', { class: 'ladder-marker-value' }, pct(value)),
    ),
    h('span', { class: 'ladder-base', style: { left: `${base}%` }, title: `Today: ${pct(base)}` }),
  );
}

function startBlock({ state, today }) {
  const { term, plan } = state;
  const blocks = plan.blocks || [];
  if (!blocks.length) return null;
  const firstDay = Math.min(...blocks.map((b) => b.day));
  const todayBlocks = blocks.filter((b) => b.day === firstDay);
  let best = null;
  for (const block of todayBlocks) {
    const gain = blockContribution(term, blocks, today, block);
    if (!best || gain > best.gain) best = { ...block, gain };
  }
  return best ? { ...best, when: firstDay } : null;
}

function tonight({ start, course, projected, actions }) {
  const topic = course.topics.find((t) => t.id === start.topicId);
  return h(
    'section',
    { class: 'tonight' },
    h('p', { class: 'eyebrow' }, start.when === 0 ? 'First block today' : `First block in ${start.when} days`),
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
          `${fmtHours(start.hours)} today, worth about ${Math.abs(start.gain).toFixed(1)} points in ${course.code}. `,
          projected ? `Paper in ${countdown(projected.examDay)}.` : ''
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
      h(
        'span',
        { class: 'section-tools' },
        h('p', { class: 'section-note' }, 'Sorted by exam date'),
        h(
          'button',
          {
            class: 'button button-small',
            type: 'button',
            onClick: () => actions.commit((term) => {
              const n = term.courses.length + 1;
              const id = `course-${Date.now().toString(36)}`;
              const date = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
              term.courses.push({
                id,
                code: `NEW-${n}`,
                name: `Course ${n}`,
                credits: 3,
                examDate: date,
                topics: [{ id: `${id}-topic-1`, name: 'First topic', weight: 100, confidence: 2, hoursToMaster: 4, keywords: [] }],
              });
            }, { message: 'Course added. Set its paper date.' }),
          },
          'Add a course',
        ),
      ),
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

export function stepper({ value, step, min, max, onChange, label, focusKey }) {
  const input = h('input', {
    class: 'stepper-input',
    type: 'number',
    inputmode: 'decimal',
    value: String(value),
    min: String(min),
    max: String(max),
    step: String(step),
    'aria-label': label || 'Hours',
    'data-focus': focusKey || null,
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


let shown = null;

function countUp(node, from, target) {
  if (!node) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    node.textContent = target.toFixed(1);
    return;
  }
  const duration = 700;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    node.textContent = (from + (target - from) * eased).toFixed(1);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function animateHero(root) {
  const node = root.querySelector('.hero-number-value');
  if (!node) return;
  const value = Number.parseFloat(node.getAttribute('data-count') || '0');
  // First paint shows the real number. Only later changes roll.
  if (shown === null) {
    shown = value;
    node.textContent = value.toFixed(1);
    return;
  }
  const from = shown;
  shown = value;
  countUp(node, from, value);
}
