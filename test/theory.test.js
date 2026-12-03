import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { topics } from '../bank.js';
import { topics as legacyTopics } from '../math.js';

const theory = JSON.parse(await readFile(new URL('../data/vilenkin-5/theory.json', import.meta.url), 'utf8'));
const topicIds = [...new Set([...topics, ...legacyTopics].map(({ id }) => id))];
const isText = value => typeof value === 'string' && value.trim().length > 0;

test('theory covers every topic on the map and every legacy topic', () => {
  assert.deepEqual(Object.keys(theory).sort(), topicIds.sort());
});

test('each theory entry has an explanation, steps, worked examples and common mistakes', () => {
  for (const [id, { summary, steps, examples, mistakes }] of Object.entries(theory)) {
    assert.ok(isText(summary), id + ': explanation');
    assert.ok(Array.isArray(steps) && steps.length >= 2 && steps.every(isText), id + ': steps');
    assert.ok(Array.isArray(examples) && examples.length >= 1 && examples.length <= 2 &&
      examples.every(isText), id + ': examples');
    assert.ok(isText(mistakes), id + ': common mistakes');
  }
});

test('the level screen opens the selected topic theory before diagnosis', async t => {
  const topic = topics.find(({ id }) => id === 'equations');
  const app = {
    querySelectorAll: () => [],
    querySelector: () => ({ focus() {} }),
    addEventListener() {}
  };
  const dialog = { showModal() { this.open = true; } };
  const title = {};
  const body = { replaceChildren() {} };
  const elements = {
    '#app': app, '#storage-warning': {}, '#theory-dialog': dialog,
    '#theory-title': title, '#theory-body': body
  };
  let click;
  globalThis.document = {
    querySelector: selector => elements[selector] ?? null,
    querySelectorAll: () => [],
    addEventListener: (type, listener) => { if (type === 'click') click = listener; },
    createElement: () => ({ append() {}, setAttribute() {}, replaceChildren() {} })
  };
  globalThis.window = {
    localStorage: { getItem: () => null },
    matchMedia: () => ({ matches: false }),
    scrollTo() {}
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => theory });
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
    globalThis.fetch = originalFetch;
  });

  await import('../app.js');
  function clickTopicButton(action, markup) {
    const tag = markup.match(new RegExp(`<button[^>]*data-action="${action}"[^>]*data-topic="${topic.id}"[^>]*>`))?.[0];
    assert.ok(tag, `Missing ${action} button for ${topic.id}`);
    const disabled = /\sdisabled\b/.test(tag);
    assert.equal(disabled, false);
    click({ target: { closest: () => ({ dataset: { action, topic: topic.id }, disabled }) } });
  }

  clickTopicButton('topic', app.innerHTML);
  const levels = app.innerHTML;
  assert.match(levels, /class="level-list"/);
  clickTopicButton('theory', levels);
  assert.equal(dialog.open, true);
  assert.equal(title.textContent, topic.title);
  assert.equal(app.innerHTML, levels);
});
