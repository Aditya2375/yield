import test from 'node:test';
import assert from 'node:assert/strict';

import { buildPlan, nextAction } from '../js/optimizer.js';
import { dayIndex, termProjection, capacityForDay } from '../js/model.js';
import { sampleState } from '../js/seed.js';

const TODAY = '2026-12-26';

function state() {
  return sampleState(TODAY);
}

test('a plan exists for the example term and stays inside the horizon', () => {
  const plan = buildPlan(state(), TODAY);
  assert.ok(plan.blocks.length > 0);
  assert.ok(plan.horizon > 0);
  const lastExam = Math.max(...state().courses.map((c) => dayIndex(c.examDate, TODAY)));
  assert.equal(plan.horizon, lastExam);
  for (const block of plan.blocks) {
    assert.ok(block.day >= 0);
    assert.ok(block.day < lastExam);
  }
});

test('no study is placed on or after the paper', () => {
  const s = state();
  const plan = buildPlan(s, TODAY);
  const examDay = new Map(s.courses.map((c) => [c.id, dayIndex(c.examDate, TODAY)]));
  for (const block of plan.blocks) {
    assert.ok(block.day < examDay.get(block.courseId), `${block.courseId} day ${block.day}`);
  }
});

test('daily hours never exceed capacity', () => {
  const s = state();
  const plan = buildPlan(s, TODAY);
  const perDay = new Map();
  for (const block of plan.blocks) perDay.set(block.day, (perDay.get(block.day) || 0) + block.hours);
  for (const [day, hours] of perDay) {
    assert.ok(hours <= capacityForDay(s, day, TODAY) + 1e-9, `day ${day} has ${hours}h`);
  }
});

test('no more than the configured number of subjects share a day', () => {
  const s = state();
  const plan = buildPlan(s, TODAY);
  const perDay = new Map();
  for (const block of plan.blocks) {
    if (!perDay.has(block.day)) perDay.set(block.day, new Set());
    perDay.get(block.day).add(block.topicId);
  }
  for (const [day, set] of perDay) {
    assert.ok(set.size <= s.settings.maxBlocksPerDay, `day ${day} has ${set.size} subjects`);
  }
});

test('no topic gets more than its daily cap', () => {
  const s = state();
  const plan = buildPlan(s, TODAY);
  const per = new Map();
  for (const block of plan.blocks) {
    const key = `${block.day}:${block.topicId}`;
    per.set(key, (per.get(key) || 0) + block.hours);
  }
  for (const [key, hours] of per) {
    assert.ok(hours <= s.settings.maxHoursPerTopicPerDay + 1e-9, key);
  }
});

test('the plan is worth more than doing nothing', () => {
  const s = state();
  const plan = buildPlan(s, TODAY);
  const planned = termProjection(s, plan.blocks, TODAY);
  const baseline = termProjection(s, [], TODAY);
  assert.ok(planned.percent > baseline.percent + 1);
});

test('more available hours never lowers the projection', () => {
  const s = state();
  const small = termProjection(s, buildPlan(s, TODAY).blocks, TODAY).percent;
  s.settings.weekdayHours = 6;
  s.settings.weekendHours = 8;
  const large = termProjection(s, buildPlan(s, TODAY).blocks, TODAY).percent;
  assert.ok(large >= small);
});

test('planning is deterministic', () => {
  const a = buildPlan(state(), TODAY).blocks;
  const b = buildPlan(state(), TODAY).blocks;
  assert.deepEqual(a, b);
});

test('a term whose papers have passed produces an empty plan', () => {
  const s = state();
  for (const c of s.courses) c.examDate = '2026-12-01';
  const plan = buildPlan(s, TODAY);
  assert.equal(plan.blocks.length, 0);
});

test('nextAction points at a topic that still has a paper ahead', () => {
  const s = state();
  const plan = buildPlan(s, TODAY);
  const next = nextAction(s, plan.blocks, TODAY);
  assert.ok(next);
  const course = s.courses.find((c) => c.id === next.courseId);
  assert.ok(course);
  assert.ok(dayIndex(course.examDate, TODAY) > 0);
  assert.ok(next.gain > 0);
});

test('a plan can be recomputed quickly enough for a slider', () => {
  const s = state();
  const start = process.hrtime.bigint();
  buildPlan(s, TODAY);
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ok(ms < 1500, `took ${ms.toFixed(0)}ms`);
});

test('a work budget bounds the plan without breaking it', () => {
  const s = state();
  const full = buildPlan(s, TODAY);
  const small = buildPlan(s, TODAY, { maxEvals: 800 });
  assert.ok(small.blocks.length < full.blocks.length);
  assert.ok(small.blocks.length > 0);
  assert.ok(small.totalGain <= full.totalGain + 1e-9);
});
