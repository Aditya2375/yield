// One course: the paper, the topics, and what each topic is currently worth.

import { h } from '../dom.js';
import { CONFIDENCE, courseProjection, dayIndex, gradeFor, marginalHour, topicWeightTotal, groupSessions } from '../model.js';
import { countdown, hours as fmtHours, longDate, marks, pct } from '../format.js';
import { stepper } from './home.js';

export function renderCourse({ state, actions, today, id }) {
  const course = state.term.courses.find((c) => c.id === id);
  if (!course) {
    return h(
      'section',
      { class: 'view-head' },
      h('p', { class: 'eyebrow' }, 'Course'),
      h('h1', { class: 'view-title' }, 'That course is not here.'),
      h('p', { class: 'view-sub' }, h('a', { href: '#/' }, 'Back to the term')),
    );
  }
  const examDay = dayIndex(course.examDate, today);
  const blocks = state.plan.blocks.filter((b) => b.courseId === course.id);
  const projection = courseProjection(course, groupSessions(blocks), examDay, state.term.settings);
  const band = gradeFor(projection.percent);
  const weightTotal = topicWeightTotal(course) || 1;

  const section = h('section', { class: 'course' });
  section.appendChild(
    h('a', { class: 'back', href: '#/' }, '← Term'),
  );
  section.appendChild(
    h(
      'div',
      { class: 'view-head course-head' },
      h(
        'div',
        {},
        h('p', { class: 'eyebrow' }, `${course.code} · ${course.credits} credits`),
        h('h1', { class: 'view-title' }, course.name),
        h(
          'p',
          { class: 'view-sub' },
          `Paper on ${longDate(course.examDate)} (${countdown(examDay)}). `,
          `${fmtHours(blocks.reduce((s, b) => s + b.hours, 0))} of study planned.`,
        ),
      ),
      h(
        'div',
        { class: 'course-score' },
        h('span', { class: 'course-score-value' }, pct(projection.percent)),
        h('span', { class: 'grade-chip grade-chip-lg' }, band.grade),
      ),
    ),
  );

  section.appendChild(settingsRow({ course, actions }));

  section.appendChild(
    h(
      'div',
      { class: 'section-head' },
      h('p', { class: 'eyebrow' }, 'Topics'),
      h('p', { class: 'section-note' }, `${course.topics.length} topics · ${weightTotal} marks between them`),
    ),
  );

  const table = h('div', { class: 'topics' });
  table.appendChild(
    h(
      'div',
      { class: 'topics-head', 'aria-hidden': 'true' },
      h('span', {}, 'Topic'),
      h('span', {}, 'Marks'),
      h('span', {}, 'Where you are'),
      h('span', {}, 'Hours to learn'),
      h('span', {}, 'At paper'),
      h('span', {}, '+1h'),
      h('span', {}, ''),
    ),
  );
  for (const topic of course.topics) {
    table.appendChild(topicRow({ course, topic, projection, actions, state, today }));
  }
  section.appendChild(table);

  section.appendChild(
    h(
      'div',
      { class: 'course-actions' },
      removeCourse({ course, actions }),
      h(
        'button',
        {
          class: 'button',
          type: 'button',
          onClick: () =>
            actions.commit((term) => {
              const target = term.courses.find((c) => c.id === course.id);
              const n = target.topics.length + 1;
              target.topics.push({
                id: `${course.id}-topic-${Date.now().toString(36)}`,
                name: `Topic ${n}`,
                weight: 10,
                confidence: 2,
                hoursToMaster: 4,
                keywords: [],
              });
            }, { message: 'Topic added.' }),
        },
        'Add a topic',
      ),
      h(
        'p',
        { class: 'fineprint' },
        'Marks are the marks this topic carries on the paper. Hours to learn is how long it takes you to go from nothing to nearly everything.',
      ),
    ),
  );

  return section;
}

function removeCourse({ course, actions }) {
  const button = h('button', { class: 'button button-danger', type: 'button' }, 'Remove this course');
  let armed = false;
  button.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      button.textContent = 'Remove it and its topics?';
      setTimeout(() => {
        armed = false;
        button.textContent = 'Remove this course';
      }, 4000);
      return;
    }
    actions.commit((term) => {
      term.courses = term.courses.filter((c) => c.id !== course.id);
    }, { message: 'Course removed.' });
    actions.navigate('#/');
  });
  return button;
}

function settingsRow({ course, actions }) {
  const update = (patch) =>
    actions.commit((term) => {
      const target = term.courses.find((c) => c.id === course.id);
      Object.assign(target, patch);
    });
  return h(
    'div',
    { class: 'settings' },
    field({
      label: 'Course code',
      value: course.code,
      onCommit: (value) => update({ code: value.toUpperCase().slice(0, 12) }),
    }),
    field({
      label: 'Name',
      value: course.name,
      onCommit: (value) => update({ name: value.slice(0, 80) }),
      wide: true,
    }),
    field({
      label: 'Credits',
      value: String(course.credits),
      type: 'number',
      min: 0,
      max: 20,
      step: 0.5,
      onCommit: (value) => update({ credits: Math.max(0, Math.min(20, Number(value) || 0)) }),
    }),
    field({
      label: 'Exam date',
      value: course.examDate,
      type: 'date',
      onCommit: (value) => update({ examDate: value }),
    }),
    removeCourse({ course, actions }),
  );
}

function field({ label, value, type = 'text', min, max, step, onCommit, wide }) {
  const input = h('input', {
    class: `field-input${wide ? ' is-wide' : ''}`,
    type,
    value,
    'data-focus': `field:${label}`,
    min: min === undefined ? null : String(min),
    max: max === undefined ? null : String(max),
    step: step === undefined ? null : String(step),
    'aria-label': label,
  });
  input.addEventListener('change', () => onCommit(input.value));
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input);
}

function topicRow({ course, topic, projection, actions, state, today }) {
  const live = projection.topics.find((t) => t.id === topic.id);
  const recall = live ? live.recall : 0;
  const gained = marginalHour(state.term, state.plan.blocks, today, course.id, topic.id);
  const update = (patch) =>
    actions.commit((term) => {
      const target = term.courses.find((c) => c.id === course.id);
      const row = target.topics.find((t) => t.id === topic.id);
      Object.assign(row, patch);
    });

  const name = h('input', {
    class: 'topic-name',
    type: 'text',
    value: topic.name,
    'aria-label': 'Topic name',
    'data-focus': `topic-name:${topic.id}`,
  });
  name.addEventListener('change', () => update({ name: name.value.slice(0, 120) }));

  const weight = h('input', {
    class: 'topic-weight',
    type: 'number',
    min: '0',
    max: '1000',
    step: '1',
    value: String(topic.weight),
    'aria-label': 'Marks on the paper',
    'data-focus': `topic-weight:${topic.id}`,
  });
  weight.addEventListener('change', () => update({ weight: Math.max(0, Math.min(1000, Number(weight.value) || 0)) }));

  const hours = stepper({
    value: topic.hoursToMaster,
    step: 0.5,
    min: 0.5,
    max: 80,
    label: 'Hours to learn',
    focusKey: `topic-hours:${topic.id}`,
    onChange: (value) => update({ hoursToMaster: value }),
  });

  const confidence = h(
    'span',
    { class: 'confidence', role: 'group', 'aria-label': 'Where you are with this topic' },
    CONFIDENCE.map((level) =>
      h(
        'button',
        {
          class: `confidence-btn${topic.confidence === level.value ? ' is-on' : ''}`,
          type: 'button',
          title: level.hint,
          'aria-pressed': topic.confidence === level.value ? 'true' : 'false',
          onClick: () => update({ confidence: level.value }),
        },
        level.label,
      ),
    ),
  );

  const remove = h(
    'button',
    { class: 'topic-remove', type: 'button', 'aria-label': `Remove ${topic.name}` },
    '×',
  );
  let armed = false;
  remove.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      remove.textContent = 'Remove?';
      remove.classList.add('is-armed');
      setTimeout(() => {
        armed = false;
        remove.textContent = '×';
        remove.classList.remove('is-armed');
      }, 3000);
      return;
    }
    actions.commit((term) => {
      const target = term.courses.find((c) => c.id === course.id);
      target.topics = target.topics.filter((t) => t.id !== topic.id);
    }, { message: 'Topic removed.' });
  });

  return h(
    'div',
    { class: 'topic-row' },
    h('span', { class: 'topic-cell topic-cell-name' }, name),
    h('span', { class: 'topic-cell' }, weight),
    h('span', { class: 'topic-cell topic-cell-confidence' }, confidence),
    h('span', { class: 'topic-cell' }, hours),
    h(
      'span',
      { class: 'topic-cell topic-cell-now' },
      h('span', { class: 'topic-now' }, pct(recall * 100, 0)),
      h(
        'span',
        { class: 'topic-now-bar' },
        h('span', { class: 'topic-now-fill', style: { width: `${Math.round(recall * 100)}%` } }),
      ),
    ),
    h('span', { class: 'topic-cell topic-cell-gain' }, gained > 0.005 ? `${marks(gained, 2)}` : '—'),
    h('span', { class: 'topic-cell topic-cell-remove' }, remove),
  );
}
