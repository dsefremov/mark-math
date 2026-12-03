import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { practiceTasks, topics, volumes } from '../bank.js';
import { checkAnswer, topics as originalTopics } from '../math.js';
import { advanceSession, freshProgress, loadProgress, recordAnswer, reviewTopics, startSession } from '../progress.js';

const bank = JSON.parse(readFileSync(new URL('../data/vilenkin-5/tasks.json', import.meta.url), 'utf8'));
const toc = JSON.parse(readFileSync(new URL('../data/vilenkin-5/toc.json', import.meta.url), 'utf8'));
const taskById = new Map(bank.map(task => [task.id, task]));
const types = ['integer', 'decimal', 'fraction'];

test('Банк задач соответствует схеме, оглавлению и правилам проверки', () => {
  const paragraphs = toc.volumes.flatMap(volume => volume.chapters.flatMap(chapter =>
    chapter.sections.flatMap(section => section.paragraphs)));
  const paragraphByNumber = new Map(paragraphs.map(paragraph => [paragraph.number, paragraph]));
  assert.equal(bank.length, 1065);
  assert.equal(taskById.size, bank.length);
  assert.deepEqual(new Set(bank.map(task => task.answerType)), new Set(types));

  for (const task of bank) {
    const { id, topic, level, paragraph, text, answerType, answer, hint, solution, acceptedAnswers } = task;
    assert.ok(id.startsWith(topic + '-'), id);
    assert.ok([1, 2, 3].includes(level), id);
    assert.ok(paragraphByNumber.has(paragraph), id);
    const belongsToTopic = paragraphByNumber.get(paragraph).topic === topic ||
      toc.crossTopics.some(entry => entry.id === topic && entry.paragraphs.includes(paragraph));
    assert.ok(belongsToTopic, id);
    assert.ok(text.trim() && hint.trim(), id);
    assert.ok(Array.isArray(solution) && solution.length > 0 && solution.every(step => step.trim()), id);
    assert.ok(answerType === 'integer' ? Number.isSafeInteger(answer) : typeof answer === 'string', id);
    assert.ok(Array.isArray(acceptedAnswers), id);
    for (const candidate of [answer, ...acceptedAnswers]) {
      assert.deepEqual(checkAnswer(String(candidate), task), { valid: true, correct: true }, id);
    }
  }
});

test('Карта включает 51 пункт в порядке учебника и две сквозные темы', () => {
  assert.deepEqual(volumes.map(volume => volume.part), [1, 2]);
  assert.deepEqual(topics.flatMap(topic => topic.paragraph ?? []), Array.from({ length: 51 }, (_, index) => index + 1));
  assert.equal(topics.length, 53);
  assert.deepEqual(new Set(topics.map(topic => topic.id)), new Set(bank.map(task => task.topic)));
  assert.ok(originalTopics.every(original => topics.some(topic => topic.id === original.id)));
});

test('Проверка integer принимает целые числа и явно указанные варианты', () => {
  const task = { answerType: 'integer', answer: 1234, acceptedAnswers: ['1235'] };
  for (const candidate of ['1 234', '1235']) {
    assert.deepEqual(checkAnswer(candidate, task), { valid: true, correct: true });
  }
  assert.deepEqual(checkAnswer('1234,0', task), { valid: false, correct: false });
  assert.deepEqual(checkAnswer('1236', task), { valid: true, correct: false });
  assert.deepEqual(checkAnswer('5.0', taskById.get('decimals-23')), { valid: true, correct: true });
  assert.deepEqual(checkAnswer('6.0', taskById.get('decimals-23')), { valid: false, correct: false });
});

test('Проверка decimal принимает запятую, точку и эквивалентное целое', () => {
  const task = { answerType: 'decimal', answer: '4,0', acceptedAnswers: ['4.1'] };
  for (const candidate of ['4', '4.00', '4,000', '4,10']) {
    assert.deepEqual(checkAnswer(candidate, task), { valid: true, correct: true });
  }
  assert.deepEqual(checkAnswer('4,00000000000000001', task), { valid: true, correct: false });
  assert.deepEqual(checkAnswer('4,0.0', task), { valid: false, correct: false });
});

test('Проверка fraction учитывает эквивалентность, смешанные числа и форму ответа', () => {
  const task = taskById.get('volumes-25');
  for (const candidate of ['34/4', '8 1/2', '8 2/4']) {
    assert.deepEqual(checkAnswer(candidate, task), { valid: true, correct: true });
  }
  assert.equal(checkAnswer('8 2/2', task).valid, false);
  assert.equal(checkAnswer('17/0', task).valid, false);
  const simple = taskById.get('mixed-numbers-06');
  assert.equal(checkAnswer('46/10', simple).correct, true);
  assert.equal(checkAnswer('4 3/5', simple).valid, false);
  const reduced = taskById.get('fraction-reduction-01');
  assert.equal(checkAnswer('7/8', reduced).correct, true);
  assert.equal(checkAnswer('14/16', reduced).valid, false);
  const withAlternative = { ...task, acceptedAnswers: ['9 1/2'] };
  assert.equal(checkAnswer('19/2', withAlternative).correct, true);
});

test('Для всех тем есть три уровня, генераторы чередуются с банком', () => {
  for (const { id } of topics) {
    for (const level of [1, 2, 3]) {
      const tasks = practiceTasks(id, level, 5, () => 0.38);
      assert.equal(tasks.length, 5);
      assert.ok(tasks.every(task => task.topic === id && task.level === level), id);
      const bankIds = tasks.filter(task => task.id).map(task => task.id);
      assert.ok(bankIds.length >= 3, id);
      assert.equal(new Set(bankIds).size, bankIds.length, id);
      if (originalTopics.some(topic => topic.id === id)) {
        assert.deepEqual(tasks.map(task => Boolean(task.id)), [true, false, true, false, true], id);
      }
    }
  }
});

test('Старое сохранение сохраняет статистику и начатую сессию и добавляет новые темы', () => {
  const old = freshProgress();
  startSession(old, 'diagnosis');
  recordAnswer(old, true);
  old.topics = Object.fromEntries(originalTopics.map(({ id }) => [id, old.topics[id]]));
  const loaded = loadProgress({ getItem: () => JSON.stringify(old) });
  assert.deepEqual(loaded.session, old.session);
  assert.equal(loaded.points, old.points);
  assert.equal(Object.keys(loaded.topics).length, 53);
  for (const { id } of originalTopics) assert.deepEqual(loaded.topics[id], old.topics[id]);
  assert.deepEqual(loaded.topics.tables, freshProgress().topics.tables);

  startSession(loaded, 'practice', 'tables');
  for (const correct of [true, true, true, false, true]) {
    recordAnswer(loaded, correct);
    advanceSession(loaded);
  }
  assert.equal(loaded.topics.tables.correct, 4);
  assert.equal(loaded.topics.tables.unlocked, 2);
  assert.deepEqual(reviewTopics(loaded).map(topic => topic.id), ['tables']);
  startSession(loaded, 'review');
  assert.equal(loaded.session.tasks.length, 1);
  assert.equal(loaded.session.tasks[0].topic, 'tables');
});
