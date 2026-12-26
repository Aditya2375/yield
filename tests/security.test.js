import test from 'node:test';
import assert from 'node:assert/strict';

import { importJSON, sanitizeState, exportJSON } from '../js/store.js';

const TODAY = '2026-12-26';

function course(overrides = {}) {
  return {
    id: 'c1',
    code: 'CS-101',
    name: 'Course',
    credits: 3,
    examDate: '2027-01-10',
    topics: [{ id: 't1', name: 'Topic', weight: 20, confidence: 2, hoursToMaster: 4 }],
    ...overrides,
  };
}

test('a term with no courses is refused rather than half-loaded', () => {
  assert.throws(() => importJSON(JSON.stringify({ courses: [] }), TODAY), /does not look like/);
  assert.throws(() => importJSON('not json', TODAY), /not a Yield term/);
  assert.throws(() => importJSON('', TODAY), /empty/);
  assert.throws(() => importJSON('x'.repeat(2 * 1024 * 1024), TODAY), /larger than/);
});

test('a flood of courses and topics is capped', () => {
  const many = {
    courses: Array.from({ length: 500 }, (_, i) =>
      course({ id: `c${i}`, topics: Array.from({ length: 500 }, (_, j) => ({ name: `t${j}` })) }),
    ),
  };
  const cleaned = sanitizeState(many, TODAY);
  assert.equal(cleaned.courses.length, 12);
  for (const c of cleaned.courses) assert.ok(c.topics.length <= 80);
});

test('markup in a name is kept as text and bounded, never interpreted', () => {
  const cleaned = sanitizeState(
    { courses: [course({ name: '<img src=x onerror=alert(1)>'.repeat(20) })] },
    TODAY,
  );
  assert.equal(typeof cleaned.courses[0].name, 'string');
  assert.ok(cleaned.courses[0].name.length <= 80);
});

test('absurd numbers are clamped to the model domain', () => {
  const cleaned = sanitizeState(
    {
      settings: { weekdayHours: 1e9, weekendHours: -1e9, halfLifeDays: 1e9, maxHoursPerTopicPerDay: 1e9 },
      courses: [course({ credits: 1e9, topics: [{ name: 't', weight: 1e9, confidence: -5, hoursToMaster: 1e9 }] })],
    },
    TODAY,
  );
  assert.equal(cleaned.settings.weekdayHours, 12);
  assert.equal(cleaned.settings.weekendHours, 0.5);
  assert.equal(cleaned.settings.halfLifeDays, 60);
  assert.equal(cleaned.settings.maxHoursPerTopicPerDay, 6);
  assert.equal(cleaned.courses[0].credits, 20);
  assert.equal(cleaned.courses[0].topics[0].weight, 1000);
  assert.equal(cleaned.courses[0].topics[0].confidence, 0);
  assert.equal(cleaned.courses[0].topics[0].hoursToMaster, 80);
});

test('a bad date falls back instead of breaking day arithmetic', () => {
  const cleaned = sanitizeState({ courses: [course({ examDate: '2027-02-31' })] }, TODAY);
  assert.equal(cleaned.courses[0].examDate, TODAY);
});

test('a round trip through export and import keeps the term', () => {
  const original = sanitizeState({ courses: [course()] }, TODAY);
  const back = importJSON(exportJSON(original), TODAY);
  assert.deepEqual(back, original);
});

test('keys that are not part of the schema are dropped', () => {
  const cleaned = sanitizeState(
    { __proto__: { polluted: true }, courses: [course({ extra: 'x', topics: [{ name: 't', evil: 1 }] })] },
    TODAY,
  );
  assert.equal(cleaned.polluted, undefined);
  assert.equal(cleaned.courses[0].extra, undefined);
  assert.equal(cleaned.courses[0].topics[0].evil, undefined);
});
