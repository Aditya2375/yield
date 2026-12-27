// Yield — the planner.
// Greedy marginal allocation of half-hour units across days, then a short
// improvement pass. The objective is the same one the interface projects:
// expected marks in every course, weighted by credits.

import {
  DEFAULT_SETTINGS,
  capacityForDay,
  dayIndex,
  normalizeSessions,
  recallAtExam,
  topicWeightTotal,
} from './model.js';

const MIN_GAIN = 0.015; // term percentage points per unit
const MAX_HORIZON = 90;

function buildTargets(state, todayISO, settings) {
  const targets = [];
  for (const course of state.courses || []) {
    const examDay = dayIndex(course.examDate, todayISO);
    if (!(examDay > 0)) continue;
    const total = topicWeightTotal(course);
    if (!(total > 0)) continue;
    const credits = Number(course.credits) || 0;
    for (const topic of course.topics || []) {
      const share = (Number(topic.weight) || 0) / total;
      targets.push({
        key: `${course.id}:${topic.id}`,
        courseId: course.id,
        topicId: topic.id,
        topic,
        examDay,
        credits: credits > 0 ? credits : 1,
        // Credit-weighted value of taking this topic from 0 to full marks.
        value: share * 100 * (credits > 0 ? credits : 1),
        sessions: [],
      });
    }
  }
  return targets;
}

function recallOf(target, settings) {
  return recallAtExam(target.topic, target.sessions, target.examDay, settings);
}

function dayUsage(sessions) {
  const map = new Map();
  for (const s of sessions) map.set(s.day, (map.get(s.day) || 0) + s.hours);
  return map;
}

export function buildPlan(state, todayISO, options = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
  const unit = settings.unit > 0 ? settings.unit : 0.5;
  const targets = buildTargets(state, todayISO, settings);
  if (targets.length === 0) return emptyPlan();

  const horizon = Math.min(
    MAX_HORIZON,
    Math.max(...targets.map((t) => t.examDay)),
  );
  const capacity = [];
  for (let day = 0; day < horizon; day += 1) capacity.push(capacityForDay(state, day, todayISO));
  const used = new Array(horizon).fill(0);
  const usedTopics = Array.from({ length: horizon }, () => new Set());
  const maxTopics = Math.max(1, settings.maxBlocksPerDay);
  const maxPerTopicDay = Math.max(unit, settings.maxHoursPerTopicPerDay);

  const started = Date.now();
  const hardStop = Number.isFinite(options.budgetMs) ? options.budgetMs : 3000;
  const maxEvals = Number.isFinite(options.maxEvals) ? options.maxEvals : 900000;
  let evals = 0;
  let guard = 0;
  const limit = options.maxUnits || 4000;
  for (;;) {
    if (guard >= limit) break;
    // A very large imported term must not freeze the tab. The work counter is
    // the real limit so a busy machine plans as well as an idle one; the clock
    // is only a last-resort stop.
    if (evals > maxEvals) break;
    if ((guard & 7) === 7 && Date.now() - started > hardStop) break;
    let best = null;
    for (const target of targets) {
      const current = recallOf(target, settings);
      if (current >= 0.999) continue;
      const perDay = dayUsage(target.sessions);
      const window = Number.isFinite(options.windowDays) ? options.windowDays : 21;
      const firstDay = Math.max(0, target.examDay - window);
      for (let day = firstDay; day < target.examDay && day < horizon; day += 1) {
        if (used[day] + unit > capacity[day] + 1e-9) continue;
        if ((perDay.get(day) || 0) + unit > maxPerTopicDay + 1e-9) continue;
        if (usedTopics[day].size >= maxTopics && !usedTopics[day].has(target.key)) continue;
        evals += 1;
        const next = recallAtExam(
          target.topic,
          [...target.sessions, { day, hours: unit }],
          target.examDay,
          settings,
        );
        const gain = target.value * (next - current);
        if (gain <= MIN_GAIN) continue;
        if (!best || gain > best.gain + 1e-12) best = { target, day, gain, next };
      }
    }
    if (!best) break;
    best.target.sessions = normalizeSessions([...best.target.sessions, { day: best.day, hours: unit }]);
    used[best.day] += unit;
    usedTopics[best.day].add(best.target.key);
    guard += 1;
  }

  if (options.improve !== false && evals < maxEvals && blocks4(targets) <= 200) {
    improve(targets, settings, used, usedTopics, capacity, horizon, maxTopics, maxPerTopicDay, unit, 400);
  }

  const blocks = [];
  for (const target of targets) {
    for (const session of target.sessions) {
      blocks.push({
        courseId: target.courseId,
        topicId: target.topicId,
        day: session.day,
        hours: session.hours,
      });
    }
  }
  blocks.sort((a, b) => a.day - b.day || a.courseId.localeCompare(b.courseId));
  return {
    blocks,
    horizon,
    capacity,
    used,
    totalGain: totalValue(targets, settings),
  };
}

function totalValue(targets, settings) {
  let sum = 0;
  for (const target of targets) sum += target.value * recallOf(target, settings);
  return sum;
}

/**
 * One short pass that tries to move each half-hour block to a better day.
 * Keeps only moves that raise the projected total, so it can never make a
 * plan worse than the greedy result.
 */
function blocks4(targets) {
  return targets.reduce((sum, t) => sum + t.sessions.length, 0);
}

function improve(targets, settings, used, usedTopics, capacity, horizon, maxTopics, maxPerTopicDay, unit, budgetMs = 60) {
  const started = Date.now();
  const moves = [];
  for (const target of targets) for (const s of target.sessions) moves.push({ target, day: s.day });
  for (let pass = 0; pass < 2; pass += 1) {
    if (Date.now() - started > budgetMs) break;
    let changed = false;
    for (const move of moves) {
      if (Date.now() - started > budgetMs) break;
      const { target } = move;
      const from = move.day;
      const base = totalValue(targets, settings);
      const before = recallOf(target, settings);
      let best = null;
      for (let day = Math.max(0, target.examDay - 21); day < target.examDay && day < horizon; day += 1) {
        if (day === from) continue;
        if (used[day] + unit > capacity[day] + 1e-9) continue;
        if (usedTopics[day].size >= maxTopics && !usedTopics[day].has(target.key)) continue;
        const perDay = dayUsage(target.sessions.filter((s) => !(s.day === from && s.hours > 0)));
        if ((perDay.get(day) || 0) + unit > maxPerTopicDay + 1e-9) continue;
        const trial = replaceOneUnit(target.sessions, from, day, unit);
        const after = recallAtExam(target.topic, trial, target.examDay, settings);
        const gain = target.value * (after - before);
        if (gain > 1e-6 && (!best || gain > best.gain)) best = { day, gain, trial, after };
      }
      if (!best) continue;
      const projected = base - target.value * before + target.value * best.after;
      if (projected <= base + 1e-9) continue;
      target.sessions = best.trial;
      used[from] -= unit;
      usedTopics[from].delete(target.key);
      if (!target.sessions.some((s) => s.day === from)) usedTopics[from].delete(target.key);
      used[best.day] += unit;
      usedTopics[best.day].add(target.key);
      move.day = best.day;
      changed = true;
    }
    if (!changed) break;
  }
}

function replaceOneUnit(sessions, from, to, unit) {
  const next = [];
  let removed = false;
  for (const s of sessions) {
    if (!removed && s.day === from) {
      const left = s.hours - unit;
      removed = true;
      if (left > 1e-9) next.push({ day: s.day, hours: left });
    } else {
      next.push({ day: s.day, hours: s.hours });
    }
  }
  next.push({ day: to, hours: unit });
  return normalizeSessions(next);
}

function emptyPlan() {
  return { blocks: [], horizon: 0, capacity: [], used: [], totalGain: 0 };
}

/** The single best thing to do next, for the "tonight" card. */
export function nextAction(state, blocks, todayISO) {
  const settings = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
  const targets = buildTargets(state, todayISO, settings);
  if (!targets.length) return null;
  for (const target of targets) {
    const mine = (blocks || []).filter((b) => b.topicId === target.topicId && b.courseId === target.courseId);
    target.sessions = normalizeSessions(mine);
  }
  let best = null;
  for (const target of targets) {
    if (!(target.examDay > 0)) continue;
    const current = recallOf(target, settings);
    if (current >= 0.999) continue;
    const next = recallAtExam(target.topic, [...target.sessions, { day: 0, hours: 1 }], target.examDay, settings);
    const gain = target.value * (next - current);
    if (!best || gain > best.gain) best = { target, gain, next };
  }
  if (!best) return null;
  return {
    courseId: best.target.courseId,
    topicId: best.target.topicId,
    gain: best.gain / best.target.credits,
    recall: best.next,
    examDay: best.target.examDay,
  };
}
