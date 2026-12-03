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
