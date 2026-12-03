import test from 'node:test';
import assert from 'node:assert/strict';
import { topics } from '../math.js';
import {
  advanceSession, freshProgress, loadProgress, recordAnswer, reviewTopics, saveProgress, startSession, topicStatus
} from '../progress.js';

function answer(progress, correct) {
  recordAnswer(progress, correct);
  advanceSession(progress);
}

test('Диагностика содержит по два задания на тему и отмечает пробелы', () => {
  const progress = freshProgress();
  startSession(progress, 'diagnosis');
  assert.equal(progress.session.tasks.length, 16);
  for (const topic of topics) {
    const tasks = progress.session.tasks.filter(task => task.topic === topic.id);
    assert.equal(tasks.length, 2);
    assert.notEqual(tasks[0].prompt, tasks[1].prompt);
  }
  for (let index = 0; index < 16; index++) answer(progress, index >= 3);
  assert.equal(progress.diagnosed, true);
  assert.deepEqual(reviewTopics(progress).map(topic => topic.id), ['natural', 'order']);
  assert.equal(topicStatus(progress.topics.natural).color, 'red');
  assert.equal(topicStatus(progress.topics.order).color, 'yellow');
  assert.equal(topicStatus(progress.topics.equations).color, 'green');
  assert.equal(progress.bestStreak, 13);
  assert.equal(progress.points, 230);
});

test('Четыре верных ответа открывают следующий уровень, два закрепляют ошибку', () => {
  const progress = freshProgress();
  startSession(progress, 'practice', 'natural', 1);
  [true, true, true, true, false].forEach(correct => answer(progress, correct));
  assert.equal(progress.topics.natural.unlocked, 2);
  assert.equal(progress.streak, 0);
  assert.equal(progress.topics.natural.toReview, 2);
  startSession(progress, 'review');
  assert.equal(progress.session.tasks.length, 2);
  progress.session.hint = true;
  answer(progress, true);
  assert.equal(progress.topics.natural.toReview, 2);
  answer(progress, true);
  assert.equal(progress.topics.natural.toReview, 1);
  startSession(progress, 'review');
  answer(progress, true);
  assert.deepEqual(reviewTopics(progress), []);
});

test('Перезагрузка сохраняет задание и уже засчитанный ответ', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const progress = freshProgress();
  startSession(progress, 'diagnosis');
  recordAnswer(progress, true);
  assert.equal(saveProgress(storage, progress), true);
  const loaded = loadProgress(storage);
  assert.deepEqual(loaded, progress);
  recordAnswer(loaded, true);
  assert.equal(loaded.points, 10);
  advanceSession(loaded);
  assert.equal(loaded.session.index, 1);
  assert.equal(saveProgress(undefined, loaded), false);
  assert.deepEqual(loadProgress({ getItem: () => 'oops' }), freshProgress());
});
