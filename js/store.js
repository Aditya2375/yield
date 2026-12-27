// Local storage, and the only gate between outside JSON and the model.
// Everything is coerced and bounded here; the views only ever see safe values.

import { DEFAULT_SETTINGS } from './model.js';
import { emptyState, sampleState } from './seed.js';

const KEY = 'yield.term.v1';
const MAX_BYTES = 1024 * 1024;
const MAX_COURSES = 12;
const MAX_TOPICS = 80;

export function loadState(todayISO) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return sampleState(todayISO);
    const parsed = JSON.parse(raw);
    const state = sanitizeState(parsed, todayISO);
    return state || sampleState(todayISO);
  } catch (error) {
    console.warn('Stored term could not be read; starting from the example.', error);
    return sampleState(todayISO);
  }
}

const MAX_STATE_BYTES = 1500000;

/** Returns true when the term reached the device. Never throws. */
export function saveState(state) {
  try {
    const payload = JSON.stringify(state);
    if (payload.length > MAX_STATE_BYTES) return false;
    localStorage.setItem(KEY, payload);
    return true;
  } catch (error) {
    console.warn('Could not save the term.', error);
    return false;
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
  } catch (error) {
    console.warn('Could not clear the term.', error);
  }
}

export function freshState(todayISO) {
  return emptyState(todayISO);
}

export function exampleState(todayISO) {
  return sampleState(todayISO);
}

export function exportJSON(state) {
  return JSON.stringify(state, null, 2);
}

export function importJSON(text, todayISO) {
  if (typeof text !== 'string' || text.length === 0) throw new Error('That file is empty.');
  if (text.length > MAX_BYTES) throw new Error('That file is larger than 1 MB.');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That is not a Yield term file.');
  }
  const state = sanitizeState(parsed, todayISO);
  if (!state) throw new Error('That file does not look like a Yield term.');
  return state;
}

function text(value, fallback, max = 120) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().slice(0, max);
  return trimmed.length ? trimmed : fallback;
}

function number(value, fallback, min, max) {
  const n = typeof value === 'number' ? value : Number.parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function integer(value, fallback, min, max) {
  return Math.round(number(value, fallback, min, max));
}

function isoDate(value, fallback) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed)) return fallback;
  // Reject dates the calendar rolls over, such as 31 February.
  if (new Date(parsed).toISOString().slice(0, 10) !== value) return fallback;
  return value;
}

function safeId(value, fallback) {
  const raw = typeof value === 'string' ? value : '';
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return cleaned || fallback;
}

function uniqueId(candidate, taken) {
  let id = candidate;
  let n = 2;
  while (taken.has(id)) {
    id = `${candidate}-${n}`;
    n += 1;
  }
  taken.add(id);
  return id;
}

export function sanitizeState(raw, todayISO) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.courses)) return null;
  const settings = { ...DEFAULT_SETTINGS };
  if (raw.settings && typeof raw.settings === 'object') {
    settings.weekdayHours = number(raw.settings.weekdayHours, settings.weekdayHours, 0.5, 12);
    settings.weekendHours = number(raw.settings.weekendHours, settings.weekendHours, 0.5, 14);
    settings.halfLifeDays = number(raw.settings.halfLifeDays, settings.halfLifeDays, 2, 60);
    settings.maxBlocksPerDay = integer(raw.settings.maxBlocksPerDay, settings.maxBlocksPerDay, 1, 8);
    settings.maxHoursPerTopicPerDay = number(raw.settings.maxHoursPerTopicPerDay, settings.maxHoursPerTopicPerDay, 0.5, 6);
  }
  const takenCourse = new Set();
  const courses = [];
  for (const [index, entry] of raw.courses.slice(0, MAX_COURSES).entries()) {
    if (!entry || typeof entry !== 'object') continue;
    const id = uniqueId(safeId(entry.id, `course-${index + 1}`), takenCourse);
    const takenTopic = new Set();
    const topics = [];
    for (const [tIndex, t] of (Array.isArray(entry.topics) ? entry.topics : []).slice(0, MAX_TOPICS).entries()) {
      if (!t || typeof t !== 'object') continue;
      topics.push({
        id: uniqueId(safeId(t.id, `${id}-topic-${tIndex + 1}`), takenTopic),
        name: text(t.name, `Topic ${tIndex + 1}`),
        weight: number(t.weight, 10, 0, 1000),
        confidence: integer(t.confidence, 0, 0, 4),
        hoursToMaster: number(t.hoursToMaster, 4, 0.5, 80),
        offset: number(t.offset, 0, 0, 1),
        keywords: Array.isArray(t.keywords)
          ? t.keywords.slice(0, 12).map((k) => text(k, '', 40)).filter(Boolean)
          : [],
      });
    }
    courses.push({
      id,
      code: text(entry.code, 'NEW', 12),
      name: text(entry.name, 'Untitled course', 80),
      credits: number(entry.credits, 3, 0, 20),
      examDate: isoDate(entry.examDate, todayISO),
      topics,
    });
  }
  if (!courses.length) return null;
  return {
    version: 1,
    term: { name: text(raw.term && raw.term.name, 'My term', 60) },
    settings,
    courses,
  };
}
