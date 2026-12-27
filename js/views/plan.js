// The plan, day by day, with the paper marked where it falls.

import { h } from '../dom.js';
import { addDays, countdown, hours as fmtHours, marks, shortDate } from '../format.js';
import { applyStudy, blockContribution, initialRecall, tauOf } from '../model.js';

export function renderPlan({ state, actions, today }) {
  const { term, plan, projection } = state;
  const courseById = new Map(term.courses.map((c) => [c.id, c]));
  const byDay = new Map();
  for (const block of plan.blocks) {
    if (!byDay.has(block.day)) byDay.set(block.day, []);
    byDay.get(block.day).push(block);
  }
  const examsByDay = new Map();
  for (const course of projection.courses) {
    if (course.examDay < 0) continue;
    if (!examsByDay.has(course.examDay)) examsByDay.set(course.examDay, []);
    examsByDay.get(course.examDay).push(course);
  }

  const section = h('section', { class: 'plan' });
  const totalHours = plan.blocks.reduce((sum, b) => sum + b.hours, 0);
  section.appendChild(
    h(
      'div',
      { class: 'view-head' },
      h(
        'div',
        {},
        h('p', { class: 'eyebrow' }, 'Plan'),
        h('h1', { class: 'view-title' }, 'Every hour, placed.'),
        h(
          'p',
          { class: 'view-sub' },
          `${fmtHours(totalHours)} across ${plan.horizon} days, ending with the last paper. Planned in half hours, no more than ${term.settings.maxBlocksPerDay} subjects a day.`,
        ),
      ),
      h(
        'div',
        { class: 'view-stat' },
        h('span', { class: 'view-stat-value' }, marks(projection.gained)),
        h('span', { class: 'view-stat-label' }, 'points on the term'),
      ),
    ),
  );

  const days = h('div', { class: 'days' });
  for (let day = 0; day < plan.horizon; day += 1) {
    const date = addDays(today, day);
    const blocks = byDay.get(day) || [];
    const exams = examsByDay.get(day) || [];
    const used = blocks.reduce((sum, b) => sum + b.hours, 0);
    const capacity = plan.capacity[day] || 0;
    const isToday = day === 0;

    days.appendChild(
      h(
        'section',
        { class: `day${isToday ? ' is-today' : ''}${exams.length ? ' has-exam' : ''}` },
        h(
          'div',
          { class: 'day-head' },
          h('span', { class: 'day-name' }, isToday ? 'Today' : shortDate(date).split(' ')[0]),
          h('span', { class: 'day-date' }, shortDate(date)),
          h(
            'span',
            { class: 'day-load' },
            h('span', { class: 'day-load-bar' },
              h('span', {
                class: 'day-load-fill',
                style: { width: `${capacity > 0 ? Math.min(100, (used / capacity) * 100) : 0}%` },
              }),
            ),
            h('span', { class: 'day-load-text' }, capacity > 0 ? `${fmtHours(used)} / ${fmtHours(capacity)}` : 'no time'),
          ),
        ),
        h(
          'div',
          { class: 'day-body' },
          exams.map((course) =>
            h(
              'div',
              { class: 'exam-rule' },
              h('span', { class: 'exam-rule-label' }, 'Paper'),
              h('span', { class: 'exam-rule-name' }, `${course.code} ${course.name}`),
              h('span', { class: 'exam-rule-grade' }, `projected ${course.grade}`),
            ),
          ),
          blocks.length
            ? blocks
                .slice()
                .sort((a, b) => b.hours - a.hours)
                .map((block) => blockRow({ block, course: courseById.get(block.courseId), state, actions, today }))
            : exams.length
              ? null
              : h('p', { class: 'day-rest' }, 'Nothing scheduled.'),
        ),
      ),
    );
  }

  section.appendChild(days);
  return section;
}

function blockRow({ block, course, state, actions, today }) {
  if (!course) return null;
  const topic = course.topics.find((t) => t.id === block.topicId);
  const gain = blockContribution(state.term, state.plan.blocks, today, block);
  return h(
    'div',
    { class: 'block' },
    h('span', { class: 'block-code' }, course.code),
    h(
      'a',
      { class: 'block-main', href: `#/course/${encodeURIComponent(course.id)}` },
      h('span', { class: 'block-topic' }, topic ? topic.name : block.topicId),
      h('span', { class: 'block-course' }, course.name),
    ),
    h('span', { class: 'block-hours' }, fmtHours(block.hours)),
    h('span', { class: 'block-gain' }, `${marks(gain, 1)} marks`),
    block.day === 0 && topic
      ? h(
          'button',
          {
            class: 'block-done',
            type: 'button',
            onClick: () => {
              const current = initialRecall(topic);
              const next = applyStudy(current, block.hours, tauOf(topic));
              actions.commit(
                (term) => {
                  const target = term.courses.find((c) => c.id === course.id);
                  const row = target.topics.find((t) => t.id === topic.id);
                  row.offset = Math.min(1, (Number(row.offset) || 0) + (next - current));
                },
                { message: `Logged ${fmtHours(block.hours)} on ${topic.name}.` },
              );
            },
          },
          'Done',
        )
      : null,
  );
}
