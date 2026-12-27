// Yield — the marks model.
// Every number the interface shows comes from the pure functions in this file.
// No DOM, no storage, no clock: callers pass `today` and settings in.

export const CONFIDENCE = [
  { value: 0, label: 'Lost', score: 0.05, hint: 'Could not answer a question on it' },
  { value: 1, label: 'Shaky', score: 0.25, hint: 'Recognise it, cannot use it' },
  { value: 2, label: 'Okay', score: 0.45, hint: 'Can do the easy parts' },
  { value: 3, label: 'Solid', score: 0.65, hint: 'Can do most of a paper' },
  { value: 4, label: 'Sharp', score: 0.85, hint: 'Could teach it' },
];

export const BANDS = [
  { grade: 'O', min: 90, points: 10 },
  { grade: 'A+', min: 80, points: 9 },
  { grade: 'A', min: 70, points: 8 },
  { grade: 'B+', min: 60, points: 7 },
  { grade: 'B', min: 50, points: 6 },
  { grade: 'C', min: 40, points: 5 },
  { grade: 'P', min: 35, points: 4 },
  { grade: 'F', min: 0, points: 0 },
];

export const DEFAULT_SETTINGS = {
  weekdayHours: 3,
  weekendHours: 5,
  halfLifeDays: 12,
  maxBlocksPerDay: 4,
  maxHoursPerTopicPerDay: 2,
  unit: 0.5,
};

const DAY_MS = 86400000;

/** Whole days from `today` to `dateISO`. Negative means the date has passed. */
export function dayIndex(dateISO, todayISO) {
  const a = Date.parse(`${todayISO}T00:00:00Z`);
  const b = Date.parse(`${dateISO}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
  return Math.round((b - a) / DAY_MS);
}

export function confidenceScore(value) {
  const row = CONFIDENCE.find((c) => c.value === value);
  return row ? row.score : CONFIDENCE[0].score;
}

/** Where the topic stands today: the confidence rating plus anything already studied. */
export function initialRecall(topic) {
  const extra = Number(topic.offset) || 0;
  return Math.min(1, Math.max(0, confidenceScore(topic.confidence) + extra));
}

/** Hours of work that move a topic 63% of the remaining way to full marks. */
export function tauOf(topic) {
  const hours = Number(topic.hoursToMaster);
  const safe = Number.isFinite(hours) && hours > 0 ? hours : 4;
  return Math.max(0.4, safe / 3);
}

/** One study session on an already-held topic. Diminishing returns. */
export function applyStudy(score, hours, tau) {
  if (!(hours > 0)) return score;
  const next = 1 - (1 - score) * Math.exp(-hours / tau);
  return Math.min(1, Math.max(score, next));
}

// What you already knew fades slowly; what you cram fades in about a week.
// Two stores: `durable` is the knowledge you walked in with, `fragile` is
// everything a study session has added since.
export const DURABLE_HALF_LIFE = 90;

/** Overnight multiplier for a given half-life, in days. */
export function dailyDecay(halfLifeDays, fallback = 10) {
  const half = Number(halfLifeDays);
  const safe = Number.isFinite(half) && half > 0 ? half : fallback;
  return Math.pow(0.5, 1 / safe);
}

/** Sessions for one topic, sorted by day, merged when they share a day. */
export function normalizeSessions(sessions) {
  const byDay = new Map();
  for (const s of sessions || []) {
    const day = Math.trunc(Number(s.day));
    const hours = Number(s.hours);
    if (!Number.isFinite(day) || !Number.isFinite(hours) || hours <= 0 || day < 0) continue;
    byDay.set(day, (byDay.get(day) || 0) + hours);
  }
  return [...byDay.entries()]
    .map(([day, hours]) => ({ day, hours }))
    .sort((a, b) => a.day - b.day);
}

/**
 * Recall on exam morning, as a fraction of full marks on the topic.
 * Study raises recall with diminishing returns; every night costs a slice.
 */
export function recallAtExam(topic, sessions, examDay, settings = DEFAULT_SETTINGS) {
  let durable = initialRecall(topic);
  let fragile = 0;
  if (!(examDay > 0)) return durable;
  const tau = tauOf(topic);
  const slow = dailyDecay(DURABLE_HALF_LIFE, 90);
  const fast = dailyDecay(settings.halfLifeDays, 10);
  const byDay = new Map();
  for (const s of normalizeSessions(sessions)) byDay.set(s.day, s.hours);
  for (let day = 0; day < examDay; day += 1) {
    const hours = byDay.get(day) || 0;
    if (hours > 0) {
      const before = durable + fragile;
      const after = applyStudy(before, hours, tau);
      fragile += after - before;
    }
    durable *= slow;
    fragile *= fast;
  }
  return Math.min(1, Math.max(0, durable + fragile));
}

export function groupSessions(blocks) {
  const map = new Map();
  for (const block of blocks || []) {
    if (!map.has(block.topicId)) map.set(block.topicId, []);
    map.get(block.topicId).push({ day: block.day, hours: block.hours });
  }
  for (const [key, list] of map) map.set(key, normalizeSessions(list));
  return map;
}

export function gradeFor(percent, bands = BANDS) {
  const sorted = [...bands].sort((a, b) => b.min - a.min);
  for (const band of sorted) if (percent >= band.min) return band;
  return sorted[sorted.length - 1];
}

export function topicWeightTotal(course) {
  return (course.topics || []).reduce((sum, t) => sum + (Number(t.weight) || 0), 0);
}

export function courseProjection(course, sessionsByTopic, examDay, settings = DEFAULT_SETTINGS) {
  const total = topicWeightTotal(course);
  let earned = 0;
  const topics = (course.topics || []).map((topic) => {
    const sessions = sessionsByTopic.get(topic.id) || [];
    const recall = recallAtExam(topic, sessions, examDay, settings);
    const weight = Number(topic.weight) || 0;
    earned += weight * recall;
    return {
      id: topic.id,
      name: topic.name,
      weight,
      recall,
      marks: weight * recall,
      hours: sessions.reduce((sum, s) => sum + s.hours, 0),
      sessions,
    };
  });
  const percent = total > 0 ? (earned / total) * 100 : 0;
  return { percent, topics, weightTotal: total, earned };
}

export function termProjection(state, blocks, todayISO) {
  const settings = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
  const sessionsByTopic = groupSessions(blocks);
  let creditSum = 0;
  let pointSum = 0;
  let weightSum = 0;
  let percentSum = 0;
  let baseCreditSum = 0;
  let basePointSum = 0;
  let baseWeightSum = 0;
  let basePercentSum = 0;

  const courses = (state.courses || []).map((course) => {
    const examDay = dayIndex(course.examDate, todayISO);
    const live = courseProjection(course, sessionsByTopic, examDay, settings);
    const base = courseProjection(course, new Map(), examDay, settings);
    const credits = Number(course.credits) || 0;
    const band = gradeFor(live.percent);
    const baseBand = gradeFor(base.percent);
    creditSum += credits;
    pointSum += credits * band.points;
    weightSum += credits;
    percentSum += credits * live.percent;
    baseCreditSum += credits;
    basePointSum += credits * baseBand.points;
    baseWeightSum += credits;
    basePercentSum += credits * base.percent;
    return {
      id: course.id,
      code: course.code,
      name: course.name,
      credits,
      examDate: course.examDate,
      examDay,
      percent: live.percent,
      baseline: base.percent,
      grade: band.grade,
      points: band.points,
      baselineGrade: baseBand.grade,
      topics: live.topics,
      hours: live.topics.reduce((sum, t) => sum + t.hours, 0),
    };
  });

  const gpa = creditSum > 0 ? pointSum / creditSum : 0;
  const percent = weightSum > 0 ? percentSum / weightSum : 0;
  const baselineGpa = baseCreditSum > 0 ? basePointSum / baseCreditSum : 0;
  const baselinePercent = baseWeightSum > 0 ? basePercentSum / baseWeightSum : 0;
  const hours = (blocks || []).reduce((sum, b) => sum + (Number(b.hours) || 0), 0);
  return {
    courses,
    gpa,
    percent,
    baselineGpa,
    baselinePercent,
    hours,
    gained: percent - baselinePercent,
  };
}

/** The marks that one more hour today would add, per topic. */
export function marginalHour(state, blocks, todayISO, courseId, topicId) {
  const settings = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
  const course = (state.courses || []).find((c) => c.id === courseId);
  if (!course) return 0;
  const topic = course.topics.find((t) => t.id === topicId);
  if (!topic) return 0;
  const examDay = dayIndex(course.examDate, todayISO);
  if (!(examDay > 0)) return 0;
  const sessions = normalizeSessions((blocks || []).filter((b) => b.topicId === topicId));
  const total = topicWeightTotal(course) || 1;
  const before = recallAtExam(topic, sessions, examDay, settings);
  const after = recallAtExam(topic, [...sessions, { day: 0, hours: 1 }], examDay, settings);
  return ((Number(topic.weight) || 0) / total) * 100 * (after - before);
}

export function capacityForDay(state, day, todayISO) {
  const settings = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
  const date = new Date(Date.parse(`${todayISO}T00:00:00Z`) + day * DAY_MS);
  const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
  return weekend ? settings.weekendHours : settings.weekdayHours;
}

/** Course marks this one block is worth, holding every other block fixed. */
export function blockContribution(state, blocks, todayISO, block) {
  const settings = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
  const course = (state.courses || []).find((c) => c.id === block.courseId);
  if (!course) return 0;
  const examDay = dayIndex(course.examDate, todayISO);
  if (!(examDay > 0)) return 0;
  const mine = blocks.filter((b) => b.courseId === block.courseId);
  const withAll = courseProjection(course, groupSessions(mine), examDay, settings);
  const without = courseProjection(
    course,
    groupSessions(mine.filter((b) => b !== block)),
    examDay,
    settings,
  );
  return withAll.percent - without.percent;
}
