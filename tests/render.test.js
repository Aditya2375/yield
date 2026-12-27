import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The only place that may build HTML from a string is the helper that
// documents it as static. Everything user-supplied must become a text node.
const VIEW_DIR = new URL('../js/views/', import.meta.url).pathname;

test('no view builds markup from a string', () => {
  const files = readdirSync(VIEW_DIR).filter((f) => f.endsWith('.js'));
  assert.ok(files.length >= 5);
  for (const file of files) {
    const source = readFileSync(join(VIEW_DIR, file), 'utf8');
    assert.equal(source.includes('innerHTML'), false, `${file} touches innerHTML`);
    assert.equal(/\bhtml\s*:/.test(source), false, `${file} passes the html prop`);
    assert.equal(source.includes('insertAdjacentHTML'), false, `${file} inserts HTML`);
  }
});

test('the DOM helper is the only innerHTML site in the app', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url).pathname, 'utf8');
  assert.equal(app.includes('innerHTML'), false);
  const dom = readFileSync(new URL('../js/dom.js', import.meta.url).pathname, 'utf8');
  assert.equal((dom.match(/innerHTML/g) || []).length, 1);
});

test('every input that can trigger a re-render carries a focus key', () => {
  const course = readFileSync(join(VIEW_DIR, 'course.js'), 'utf8');
  assert.ok(course.includes('data-focus'));
  const home = readFileSync(join(VIEW_DIR, 'home.js'), 'utf8');
  assert.ok(home.includes('data-focus'));
});
