import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyStudy,
  courseProjection,
  dayIndex,
  gradeFor,
  marginalHour,
  initialRecall,
  recallAtExam,
  termProjection,
  dailyDecay,
} from '../js/model.js';
import { sanitizeState } from '../js/store.js';

const TODAY = '2026-12-26';

function topic(overrides = {}) {
  return { id: 't1', name: 'Topic', weight: 20, confidence: 2, hoursToMaster: 6, keywords: [], ...overrides };
}

function course(overrides = {}) {
  return {
    id: 'c1',
    code: 'CS-101',
    name: 'Course',
    credits: 4,
    examDate: '2027-01-05',
    topics: [topic()],
    ...overrides,
  };
}

test('dayIndex counts whole days between two dates', () => {
  assert.equal(dayIndex('2026-12-26', TODAY), 0);
  assert.equal(dayIndex('2026-12-27', TODAY), 1);
  assert.equal(dayIndex('2027-01-05', TODAY), 10);
  assert.equal(dayIndex('2026-12-25', TODAY), -1);
  assert.ok(Number.isNaN(dayIndex('not-a-date', TODAY)));
});

test('study has diminishing returns and never overshoots', () => {
  const first = applyStudy(0.2, 1, 2) - 0.2;
  const second = applyStudy(applyStudy(0.2, 1, 2), 1, 2) - applyStudy(0.2, 1, 2);
  assert.ok(first > second, 'second hour should add less than the first');
  assert.ok(applyStudy(0.9, 40, 2) <= 1);
});

test('study never lowers recall', () => {
  for (const score of [0, 0.1, 0.5, 0.9, 1]) {
    assert.ok(applyStudy(score, 0.5, 3) >= score);
  }
});

test('recall decays toward the exam with no study', () => {
  const t = topic({ confidence: 4 });
  const today = recallAtExam(t, [], 0);
  const later = recallAtExam(t, [], 20);
  assert.ok(later < today);
  assert.ok(later > 0);
});

test('a session the day before the paper beats the same session weeks earlier', () => {
  const t = topic({ confidence: 1, hoursToMaster: 6 });
  const late = recallAtExam(t, [{ day: 9, hours: 2 }], 10);
  const early = recallAtExam(t, [{ day: 0, hours: 2 }], 10);
  assert.ok(late > early);
});

test('more study never lowers the exam-day recall', () => {
  const t = topic({ confidence: 1 });
  const one = recallAtExam(t, [{ day: 3, hours: 1 }], 6);
  const two = recallAtExam(t, [{ day: 3, hours: 2 }], 6);
  assert.ok(two > one);
});

test('grade bands pick the right letter at the boundaries', () => {
  assert.equal(gradeFor(90).grade, 'O');
  assert.equal(gradeFor(89.99).grade, 'A+');
  assert.equal(gradeFor(70).grade, 'A');
  assert.equal(gradeFor(60).grade, 'B+');
  assert.equal(gradeFor(34.9).grade, 'F');
  assert.equal(gradeFor(0).grade, 'F');
});

test('course projection is the weighted mean of topic recall', () => {
  const c = course({
    topics: [
      topic({ id: 'a', weight: 30, confidence: 4 }),
      topic({ id: 'b', weight: 70, confidence: 0 }),
    ],
  });
  const projection = courseProjection(c, new Map(), 10);
  const expected = (30 * recallAtExam(c.topics[0], [], 10) + 70 * recallAtExam(c.topics[1], [], 10)) / 100;
  assert.ok(Math.abs(projection.percent - expected * 100) < 1e-9);
});

test('a course with no marks reports zero instead of NaN', () => {
  const c = course({ topics: [topic({ weight: 0 })] });
  const projection = courseProjection(c, new Map(), 10);
  assert.equal(projection.percent, 0);
});

test('term projection weights courses by credit', () => {
  const state = {
    settings: {},
    courses: [
      course({ id: 'a', credits: 4, examDate: '2027-01-05', topics: [topic({ id: 'x', confidence: 4 })] }),
      course({ id: 'b', credits: 1, examDate: '2027-01-06', topics: [topic({ id: 'y', confidence: 0 })] }),
    ],
  };
  const projection = termProjection(state, [], TODAY);
  const a = projection.courses.find((c) => c.id === 'a').percent;
  const b = projection.courses.find((c) => c.id === 'b').percent;
  assert.ok(Math.abs(projection.percent - (a * 4 + b * 1) / 5) < 1e-9);
  assert.ok(projection.gpa > 0);
});

test('study raises the projection above the do-nothing baseline', () => {
  const state = { settings: {}, courses: [course({ topics: [topic({ confidence: 0 })] })] };
  const baseline = termProjection(state, [], TODAY);
  const planned = termProjection(
    state,
    [{ courseId: 'c1', topicId: 't1', day: 4, hours: 3 }],
    TODAY,
  );
  assert.ok(planned.percent > baseline.percent);
});

test('the marginal hour falls as a topic improves', () => {
  const state = { settings: {}, courses: [course({ topics: [topic({ confidence: 0, weight: 100 })] })] };
  const first = marginalHour(state, [], TODAY, 'c1', 't1');
  const later = marginalHour(
    state,
    [{ courseId: 'c1', topicId: 't1', day: 0, hours: 4 }],
    TODAY,
    'c1',
    't1',
  );
  assert.ok(first > later);
});

test('dailyDecay gives the fraction left after one night', () => {
  const factor = dailyDecay(10);
  assert.ok(factor > 0.9 && factor < 1);
  assert.ok(Math.abs(Math.pow(factor, 10) - 0.5) < 1e-12);
  assert.equal(dailyDecay(0), dailyDecay(10, 10));
  assert.equal(dailyDecay('nonsense'), dailyDecay(10, 10));
});

test('what you already know fades slowly', () => {
  const sharp = topic({ confidence: 4 });
  const month = recallAtExam(sharp, [], 30);
  assert.ok(month > 0.6, `a sharp topic should still be above 60% after a month, got ${month}`);
});

test('crammed knowledge fades faster than knowledge you walked in with', () => {
  const blank = topic({ confidence: 0, hoursToMaster: 4 });
  const studied = recallAtExam(blank, [{ day: 0, hours: 2 }], 1);
  const aWeekLater = recallAtExam(blank, [{ day: 0, hours: 2 }], 7);
  const aMonthLater = recallAtExam(blank, [{ day: 0, hours: 2 }], 30);
  assert.ok(studied > aWeekLater);
  assert.ok(aWeekLater > aMonthLater);
});

test('sanitizeState rejects rubbish and bounds real files', () => {
  assert.equal(sanitizeState(null, TODAY), null);
  assert.equal(sanitizeState({}, TODAY), null);
  assert.equal(sanitizeState({ courses: [] }, TODAY), null);

  const cleaned = sanitizeState(
    {
      term: { name: '  Term  ' },
      settings: { weekdayHours: 999, halfLifeDays: -5, maxBlocksPerDay: 99 },
      courses: [
        {
          id: 'bad id!',
          code: 'x'.repeat(50),
          name: 'Course',
          credits: 99,
          examDate: '2027-13-45',
          topics: [{ name: 'T', weight: -4, confidence: 12, hoursToMaster: 0 }],
        },
      ],
    },
    TODAY,
  );
  assert.ok(cleaned);
  assert.equal(cleaned.settings.weekdayHours, 12);
  assert.equal(cleaned.settings.halfLifeDays, 2);
  assert.equal(cleaned.settings.maxBlocksPerDay, 8);
  assert.equal(cleaned.courses[0].id, 'badid');
  assert.equal(cleaned.courses[0].code.length, 12);
  assert.equal(cleaned.courses[0].credits, 20);
  assert.equal(cleaned.courses[0].examDate, TODAY);
  assert.equal(cleaned.courses[0].topics[0].weight, 0);
  assert.equal(cleaned.courses[0].topics[0].confidence, 4);
  assert.equal(cleaned.courses[0].topics[0].hoursToMaster, 0.5);
});

test('sanitizeState keeps ids unique inside a course', () => {
  const cleaned = sanitizeState(
    {
      courses: [
        {
          id: 'c',
          code: 'C',
          name: 'C',
          credits: 3,
          examDate: '2027-01-01',
          topics: [
            { id: 'same', name: 'A', weight: 10, confidence: 1, hoursToMaster: 3 },
            { id: 'same', name: 'B', weight: 10, confidence: 1, hoursToMaster: 3 },
          ],
        },
      ],
    },
    TODAY,
  );
  const ids = cleaned.courses[0].topics.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('study already done shows up in where the topic stands today', () => {
  const t = topic({ confidence: 1, offset: 0.2 });
  assert.ok(initialRecall(t) > 0.25);
  assert.equal(initialRecall(topic({ confidence: 4, offset: 5 })), 1);
  assert.equal(initialRecall(topic({ confidence: 0, offset: -3 })), 0);
});

test('logging a block raises the projection without touching the plan maths', () => {
  const base = { settings: {}, courses: [course({ topics: [topic({ confidence: 1, weight: 100 })] })] };
  const before = termProjection(base, [], TODAY).percent;
  const studied = {
    settings: {},
    courses: [course({ topics: [topic({ confidence: 1, weight: 100, offset: 0.25 })] })],
  };
  const after = termProjection(studied, [], TODAY).percent;
  assert.ok(after > before + 1);
});
