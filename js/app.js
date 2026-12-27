// App shell: state, routing, and the one place a change is committed.

import { h, clear } from './dom.js';
import { todayISO, countdown, shortDate } from './format.js';
import { buildPlan } from './optimizer.js';
import { termProjection, dayIndex } from './model.js';
import { loadState, saveState, clearState, exampleState, freshState, exportJSON, importJSON } from './store.js';
import { renderHome, animateHero } from './views/home.js';
import { renderPlan } from './views/plan.js';
import { renderCourse } from './views/course.js';
import { renderModel } from './views/model.js';
import { renderData } from './views/data.js';

const TODAY = todayISO();
const STILL = new URLSearchParams(window.location.search).has('still');
if (STILL) document.documentElement.classList.add('is-still');

const state = {
  term: null,
  plan: null,
  projection: null,
  route: parseRoute(),
  toast: '',
};

function parseRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { name: 'home' };
  const [name, param] = hash.split('/');
  if (name === 'course' && param) return { name: 'course', id: decodeURIComponent(param) };
  if (['plan', 'model', 'data'].includes(name)) return { name };
  return { name: 'home' };
}

function recompute() {
  state.plan = buildPlan(state.term, TODAY);
  state.projection = termProjection(state.term, state.plan.blocks, TODAY);
}

function commit(mutator, options = {}) {
  if (mutator) mutator(state.term);
  recompute();
  const saved = saveState(state.term);
  render();
  if (!saved) flash('Could not save on this device. Export your term to keep it.');
  else if (options.message) flash(options.message);
}

let flashTimer = null;
function flash(message) {
  state.toast = message;
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('is-visible');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => node.classList.remove('is-visible'), 2600);
}

function navigate(hash) {
  window.location.hash = hash;
}

const actions = {
  commit,
  navigate,
  replaceTerm(nextTerm, message) {
    state.term = nextTerm;
    recompute();
    saveState(state.term);
    render();
    if (message) flash(message);
  },
  resetToExample() {
    state.term = exampleState(TODAY);
    recompute();
    saveState(state.term);
    navigate('#/');
    render();
    flash('Example term loaded.');
  },
  resetToBlank() {
    state.term = freshState(TODAY);
    recompute();
    saveState(state.term);
    navigate('#/');
    render();
    flash('Blank term started.');
  },
  exportFile() {
    const blob = new Blob([exportJSON(state.term)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: `yield-${TODAY}.json` });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash('Term file downloaded.');
  },
  importText(text) {
    try {
      const next = importJSON(text, TODAY);
      state.term = next;
      recompute();
      saveState(state.term);
      navigate('#/');
      render();
      flash('Term imported.');
    } catch (error) {
      flash(error.message || 'That file could not be read.');
    }
  },
  clearAll() {
    clearState();
    state.term = freshState(TODAY);
    recompute();
    saveState(state.term);
    navigate('#/');
    render();
    flash('Everything cleared.');
  },
};

function nextExam(projection) {
  const upcoming = projection.courses
    .filter((c) => c.examDay >= 0)
    .sort((a, b) => a.examDay - b.examDay);
  return upcoming[0] || null;
}

function renderMasthead() {
  const next = nextExam(state.projection);
  return h(
    'header',
    { class: 'masthead' },
    h(
      'a',
      { class: 'brand', href: '#/' },
      h('span', { class: 'brand-name' }, 'Yield'),
      h('span', { class: 'brand-dot', 'aria-hidden': 'true' }),
    ),
    h(
      'nav',
      { class: 'nav', 'aria-label': 'Sections' },
      navLink('Term', '#/', state.route.name === 'home'),
      navLink('Plan', '#/plan', state.route.name === 'plan'),
      navLink('How it works', '#/model', state.route.name === 'model'),
      navLink('Data', '#/data', state.route.name === 'data'),
    ),
    h(
      'p',
      { class: 'masthead-meta' },
      h('span', { class: 'masthead-term' }, state.term.term.name),
      next
        ? h(
            'span',
            { class: 'masthead-next' },
            ` · ${next.code} ${countdown(next.examDay)}`,
          )
        : null,
    ),
  );
}

function navLink(label, href, active) {
  return h(
    'a',
    { class: `nav-link${active ? ' is-active' : ''}`, href, 'aria-current': active ? 'page' : null },
    label,
  );
}

function render() {
  const root = document.getElementById('app');
  const active = document.activeElement;
  const focusKey = active && active.getAttribute ? active.getAttribute('data-focus') : null;
  const view = {
    home: () => renderHome({ state, actions, today: TODAY }),
    plan: () => renderPlan({ state, actions, today: TODAY }),
    course: () => renderCourse({ state, actions, today: TODAY, id: state.route.id }),
    model: () => renderModel({ state, actions, today: TODAY }),
    data: () => renderData({ state, actions, today: TODAY }),
  }[state.route.name];

  clear(root);
  root.appendChild(renderMasthead());
  const main = h('main', { id: 'main', class: `view view-${state.route.name}` });
  main.appendChild(view ? view() : renderHome({ state, actions, today: TODAY }));
  root.appendChild(main);
  root.appendChild(
    h(
      'footer',
      { class: 'footer' },
      h('p', {}, 'Yield — a planner that spends your hours where they earn marks.'),
      h('p', { class: 'footer-fine' }, 'Everything stays in this browser. No account, no server, no upload.'),
    ),
  );
  document.title = `${state.term.term.name} · Yield`;
  if (focusKey) {
    const again = root.querySelector(`[data-focus="${focusKey.replace(/"/g, '\\"')}"]`);
    if (again) again.focus({ preventScroll: true });
  }
  if (state.route.name === 'home' && !STILL) requestAnimationFrame(() => animateHero(document));
}

window.addEventListener('hashchange', () => {
  state.route = parseRoute();
  render();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
});

state.term = loadState(TODAY);
recompute();
render();

// Offline shell, only where a service worker can exist.
if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname !== 'localhost') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((error) => console.warn('Offline shell unavailable.', error));
  });
}

// Exposed for the browser console and for smoke tests.
window.yieldApp = { state, actions, recompute };
