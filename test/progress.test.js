import test from 'node:test';
import assert from 'node:assert/strict';
import { topics as bookTopics } from '../bank.js';
import { topics } from '../math.js';
import {
  advanceSession, freshProgress, loadProgress, recordAnswer, reviewTopics, saveProgress, startSession,
  topicPerformance, topicStatus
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

test('Диаграмма включает 53 темы в порядке учебника, даже если прогресс пуст', () => {
  const chapters = topicPerformance(freshProgress());
  assert.deepEqual(chapters.map(chapter => chapter.number), [1, 2]);
  assert.deepEqual(chapters.map(chapter => chapter.sections.map(section => section.number)), [
    [1, 2, 3, 4], [5, 6, 7]
  ]);
  const rows = chapters.flatMap(chapter => chapter.sections.flatMap(section => section.topics));
  assert.equal(rows.length, 53);
  assert.deepEqual(rows.map(row => row.id), bookTopics.map(topic => topic.id));
  assert.ok([...chapters, ...rows].every(row => row.total === 0 && row.percent === null && row.color === 'neutral'));
  assert.ok(chapters.every(chapter => chapter.started === 0));
});

test('Диаграмма использует все попытки и применяет пороги 50% и 80%', () => {
  const progress = freshProgress();
  const cases = [
    ['tables', 3, 0, 0, 'red'],
    ['place-value', 100, 49, 49, 'red'],
    ['segments', 2, 1, 50, 'yellow'],
    ['lines-and-rays', 1000, 799, 79.9, 'yellow'],
    ['scales', 5, 4, 80, 'green']
  ];
  for (const [id, total, correct] of cases) {
    Object.assign(progress.topics[id], { total, correct, recent: [false] });
  }
  const [chapter, unstartedChapter] = topicPerformance(progress);
  assert.deepEqual(chapter.sections[0].topics.slice(0, cases.length)
    .map(({ id, total, correct, percent, color }) => [id, total, correct, percent, color]), cases);
  assert.equal(chapter.total, 1110);
  assert.equal(chapter.correct, 853);
  assert.equal(chapter.percent, 85300 / 1110);
  assert.equal(chapter.color, 'yellow');
  assert.equal(chapter.started, 5);
  assert.equal(chapter.topicCount + unstartedChapter.topicCount, 53);
  assert.equal(unstartedChapter.percent, null);
});

test('Старое сохранение даёт накопительные показатели и пустые строки для новых тем', () => {
  const old = freshProgress();
  old.topics = Object.fromEntries(topics.map(({ id }) => [id, old.topics[id]]));
  startSession(old, 'practice', 'natural');
  [true, false, true, true, true].forEach(correct => answer(old, correct));

  const [chapter] = topicPerformance(loadProgress({ getItem: () => JSON.stringify(old) }));
  const natural = chapter.sections[1].topics.find(topic => topic.id === 'natural');
  const [tables] = chapter.sections[0].topics;
  assert.equal(chapter.total, 5);
  assert.equal(chapter.started, 1);
  assert.equal(natural.percent, 80);
  assert.equal(natural.total, 5);
  assert.equal(tables.color, 'neutral');
});
