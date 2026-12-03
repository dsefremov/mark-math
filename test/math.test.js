import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer, generateTask, topics } from '../math.js';

const expected = {
  natural: [['24 + 10', '34'], ['34 − 10', '24'], ['24 × 10', '240'], ['240 ÷ 10', '24']],
  order: [['24 + 10 × 3', '54'], ['(24 + 10) × 3', '102'], ['54 − 10 × (27 − 24)', '24']],
  equations: [['x + 10 = 34', '24'], ['x × 10 = 240', '24'], ['(x − 10) × 3 = 72', '34']],
  fractions: [['24/37 + 10/37', '34/37'], ['34/37 − 10/37', '24/37'], ['Найди 3/10 от числа 240.', '72']],
  decimals: [['0,24 + 0,10', '0,34'], ['0,34 − 0,10', '0,24'], ['0,24 × 3', '0,72']],
  percent: [['Найди 10 % от числа 2400.', '240'], ['Найди 100 % от числа 240.', '240'], [/2400 ₽.*10 %/, '2160']],
  geometry: [[/24 см и 10 см/, '68'], [/24 см и 10 см/, '240'], [/12 см/, '9']],
  words: [[/10 полок.*24 книги.*3 книги/, '237'], [/240 км за 10 ч/, '24'], [/24 км\/ч и 10 км\/ч.*3 ч/, '102']]
};

for (const topic of topics) {
  test(topic.title + ': все варианты дают ожидаемые ответы', () => {
    expected[topic.id].forEach(([prompt, answer], variant) => {
      const task = generateTask(topic.id, 3, () => 0.38, variant);
      if (typeof prompt === 'string') assert.equal(task.prompt, prompt);
      else assert.match(task.prompt, prompt);
      assert.equal(task.answer, answer);
      assert.ok(task.hint && task.steps.length);
      assert.deepEqual(checkAnswer(answer, task), { valid: true, correct: true });
    });
  });
}

test('Генераторы меняют числа и сохраняют корректный формат на всех уровнях', () => {
  for (const { id } of topics) {
    for (const level of [1, 2, 3]) {
      const low = generateTask(id, level, () => 0);
      const high = generateTask(id, level, () => 0.99999);
      assert.notEqual(low.prompt, high.prompt);
      for (const task of [low, high]) {
        assert.equal(checkAnswer(task.answer, task).correct, true);
        assert.equal(checkAnswer(task.format === 'fraction' ? '0/1' : '0', task).correct, false);
      }
    }
  }
});

test('Целые числа поддерживают пробелы между группами разрядов', () => {
  const task = { format: 'whole', answer: '1234' };
  for (const input of ['1234', ' 001234  ', '1 234', '1\u202f234']) {
    assert.deepEqual(checkAnswer(input, task), { valid: true, correct: true });
  }
  assert.deepEqual(checkAnswer('1235', task), { valid: true, correct: false });
  for (const input of ['', '12 34', '1234 см', '1234.0', '1e3', '0x4d2', null]) {
    assert.deepEqual(checkAnswer(input, task), { valid: false, correct: false });
  }
});

test('Десятичные числа сравниваются точно, с точкой или запятой', () => {
  const task = { format: 'decimal', answer: '0,30' };
  for (const input of ['0.3', '0,30', '00.3000']) {
    assert.deepEqual(checkAnswer(input, task), { valid: true, correct: true });
  }
  assert.deepEqual(checkAnswer('0,30000000000000001', task), { valid: true, correct: false });
  assert.equal(checkAnswer('0,3.0', task).valid, false);
});

test('Равные дроби засчитываются, нулевой знаменатель отклоняется', () => {
  const task = { format: 'fraction', answer: '2/6' };
  for (const input of ['1/3', ' 4 / 12 ', '1000000000000000000/3000000000000000000']) {
    assert.deepEqual(checkAnswer(input, task), { valid: true, correct: true });
  }
  assert.deepEqual(checkAnswer('2/5', task), { valid: true, correct: false });
  for (const input of ['2/0', '2//6', '2', '0.33333']) assert.equal(checkAnswer(input, task).valid, false);
});
