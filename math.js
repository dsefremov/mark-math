export const topics = [
  { id: 'natural', title: 'Натуральные числа', detail: 'Сложение, вычитание, умножение и деление', icon: '123', color: 'violet' },
  { id: 'order', title: 'Порядок действий', detail: 'Выражения со скобками и без', icon: '( )', color: 'mint' },
  { id: 'equations', title: 'Уравнения', detail: 'Находим неизвестное число', icon: 'x =', color: 'peach' },
  { id: 'fractions', title: 'Обыкновенные дроби', detail: 'Доли, числители и знаменатели', icon: '½', color: 'blue' },
  { id: 'decimals', title: 'Десятичные дроби', detail: 'Вычисления с запятой', icon: '0,5', color: 'pink' },
  { id: 'percent', title: 'Проценты', detail: 'Сотые доли и процент от числа', icon: '%', color: 'violet' },
  { id: 'geometry', title: 'Периметр и площадь', detail: 'Прямоугольники и квадраты', icon: '▱', color: 'mint' },
  { id: 'words', title: 'Текстовые задачи', detail: 'Переводим условие в действия', icon: '…', color: 'peach' }
];

const decimal = (n, scale) => (n / scale).toFixed(scale === 10 ? 1 : 2).replace('.', ',');
function books(count) {
  const end = count % 10;
  if (count % 100 >= 11 && count % 100 <= 14) return 'книг';
  if (end === 1) return 'книге';
  return end >= 2 && end <= 4 ? 'книги' : 'книг';
}

const whole = (prompt, answer, hint, steps, unit = '') =>
  ({ prompt, answer: String(answer), hint, steps, unit, format: 'whole' });

const generators = {
  natural: [
    (a, b) => whole(a + ' + ' + b, a + b, 'Сложи отдельно десятки и единицы.', [
      'Представь второе слагаемое как ' + (b - b % 10) + ' + ' + b % 10 + '.',
      a + ' + ' + (b - b % 10) + ' + ' + b % 10 + ' = ' + (a + b) + '.'
    ]),
    (a, b) => whole((a + b) + ' − ' + b, a, 'Вычти по частям: сначала десятки, потом единицы.', [
      (a + b) + ' − ' + (b - b % 10) + ' = ' + (a + b % 10) + '.',
      (a + b % 10) + ' − ' + b % 10 + ' = ' + a + '.'
    ]),
    (a, b) => whole(a + ' × ' + b, a * b, 'Умножь десятки и единицы первого множителя по отдельности.', [
      (a - a % 10) + ' × ' + b + ' + ' + a % 10 + ' × ' + b + ' = ' + (a * b) + '.'
    ]),
    (a, b) => whole((a * b) + ' ÷ ' + b, a, 'Найди число, при умножении которого на делитель получится делимое.', [
      b + ' × ' + a + ' = ' + (a * b) + ', значит частное равно ' + a + '.'
    ])
  ],
  order: [
    (a, b, c) => whole(a + ' + ' + b + ' × ' + c, a + b * c, 'Умножение выполняют раньше сложения.', [
      b + ' × ' + c + ' = ' + (b * c) + '.',
      a + ' + ' + (b * c) + ' = ' + (a + b * c) + '.'
    ]),
    (a, b, c) => whole('(' + a + ' + ' + b + ') × ' + c, (a + b) * c, 'Начни со скобок.', [
      a + ' + ' + b + ' = ' + (a + b) + '.',
      (a + b) + ' × ' + c + ' = ' + ((a + b) * c) + '.'
    ]),
    (a, b, c) => whole((a + b * c) + ' − ' + b + ' × (' + (a + c) + ' − ' + a + ')', a, 'Начни со скобок, затем выполни умножение.', [
      (a + c) + ' − ' + a + ' = ' + c + '.',
      b + ' × ' + c + ' = ' + (b * c) + '.',
      (a + b * c) + ' − ' + (b * c) + ' = ' + a + '.'
    ])
  ],
  equations: [
    (a, b) => whole('x + ' + b + ' = ' + (a + b), a, 'Из суммы вычти известное слагаемое.', [
      'x = ' + (a + b) + ' − ' + b + ' = ' + a + '.'
    ]),
    (a, b) => whole('x × ' + b + ' = ' + (a * b), a, 'Раздели произведение на известный множитель.', [
      'x = ' + (a * b) + ' ÷ ' + b + ' = ' + a + '.'
    ]),
    (a, b, c) => whole('(x − ' + b + ') × ' + c + ' = ' + (a * c), a + b, 'Сначала найди значение выражения в скобках.', [
      'x − ' + b + ' = ' + (a * c) + ' ÷ ' + c + ' = ' + a + '.',
      'x = ' + a + ' + ' + b + ' = ' + (a + b) + '.'
    ])
  ],
  fractions: [
    (a, b, c) => fraction(a, b, a + b + c, '+'),
    (a, b, c) => fraction(a + b, b, a + b + c, '−'),
    (a, b, c) => whole('Найди ' + c + '/' + b + ' от числа ' + (a * b) + '.', a * c,
      'Раздели число на знаменатель, затем умножь на числитель.', [
        (a * b) + ' ÷ ' + b + ' = ' + a + ' (одна доля).',
        a + ' × ' + c + ' = ' + (a * c) + '.'
      ])
  ],
  decimals: [
    (a, b, c, level) => decimalTask(a, b, level === 1 ? 10 : 100, '+'),
    (a, b, c, level) => decimalTask(a + b, b, level === 1 ? 10 : 100, '−'),
    (a, b, c) => decimalTask(a, c, 100, '×')
  ],
  percent: [
    (a, b) => percentTask(a * 100, b),
    (a, b) => percentTask(a * 10, ((b - 1) % 10 + 1) * 10),
    (a, b, c) => {
      const total = a * 100;
      const discount = a * b;
      return whole('Игра стоит ' + total + ' ₽. Скидка — ' + b + ' %. Сколько рублей нужно заплатить?', total - discount,
        'Найди сумму скидки и вычти её из исходной цены.', [
          total + ' ÷ 100 × ' + b + ' = ' + discount + ' ₽ (скидка).',
          total + ' − ' + discount + ' = ' + (total - discount) + ' ₽.'
        ], '₽');
    }
  ],
  geometry: [
    (a, b) => whole('Найди периметр прямоугольника со сторонами ' + a + ' см и ' + b + ' см.', 2 * (a + b),
      'У прямоугольника две пары равных сторон.', ['2 × (' + a + ' + ' + b + ') = ' + 2 * (a + b) + ' см.'], 'см'),
    (a, b) => whole('Найди площадь прямоугольника со сторонами ' + a + ' см и ' + b + ' см.', a * b,
      'Умножь длину на ширину.', [a + ' × ' + b + ' = ' + (a * b) + ' см².'], 'см²'),
    (a, b, c) => whole('Периметр квадрата — ' + 4 * c + ' см. Чему равна его площадь?', c * c,
      'Сначала найди сторону квадрата по периметру.', [
        4 * c + ' ÷ 4 = ' + c + ' см (сторона).',
        c + ' × ' + c + ' = ' + c * c + ' см².'
      ], 'см²')
  ],
  words: [
    (a, b, c) => whole('На каждой из ' + b + ' полок стоит по ' + a + ' ' + books(a) + '. Ученики взяли ' + c + ' книги. Сколько книг осталось?', a * b - c,
      'Сначала узнай, сколько книг было на всех полках.', [
        a + ' × ' + b + ' = ' + (a * b) + ' (было).',
        (a * b) + ' − ' + c + ' = ' + (a * b - c) + ' (осталось).'
      ]),
    (a, b) => whole('Велосипедист проехал ' + (a * b) + ' км за ' + b + ' ч с постоянной скоростью. Какова его скорость?', a,
      'Скорость равна расстоянию, делённому на время.', [(a * b) + ' ÷ ' + b + ' = ' + a + ' км/ч.'], 'км/ч'),
    (a, b, c) => whole('Два велосипедиста выехали навстречу друг другу со скоростями ' + a + ' км/ч и ' + b + ' км/ч. Через ' + c +
      ' ч они встретились. Какое расстояние было между ними в начале?', (a + b) * c,
    'За час велосипедисты вместе проезжают сумму своих скоростей.', [
      a + ' + ' + b + ' = ' + (a + b) + ' км/ч (скорость сближения).',
      (a + b) + ' × ' + c + ' = ' + ((a + b) * c) + ' км.'
    ], 'км')
  ]
};

function fraction(a, b, denominator, sign) {
  const numerator = sign === '+' ? a + b : a - b;
  const answer = numerator + '/' + denominator;
  return {
    ...whole(a + '/' + denominator + ' ' + sign + ' ' + b + '/' + denominator, answer,
      'Выполни действие с числителями. Знаменатель останется прежним.',
      [a + ' ' + sign + ' ' + b + ' = ' + numerator + ' (числитель).', 'Получается ' + answer + '.']),
    format: 'fraction'
  };
}

function decimalTask(a, b, scale, sign) {
  const first = decimal(a, scale);
  const second = sign === '×' ? b : decimal(b, scale);
  const results = { '+': a + b, '−': a - b, '×': a * b };
  const value = results[sign];
  const answer = decimal(value, scale);
  const place = scale === 10 ? 'десятых' : 'сотых';
  const hint = sign === '×' ? 'Умножь без запятой, затем отдели столько знаков, сколько было в дроби.'
    : 'Вычисляй по разрядам. При записи в столбик поставь запятую под запятой.';
  return {
    ...whole(first + ' ' + sign + ' ' + second, answer, hint, [
      first + ' — это ' + a + ' ' + place + '.',
      a + ' ' + sign + ' ' + b + ' = ' + value + ', то есть ' + value + ' ' + place + ' или ' + answer + '.'
    ]),
    format: 'decimal'
  };
}

function percentTask(total, percent) {
  const answer = total * percent / 100;
  return whole('Найди ' + percent + ' % от числа ' + total + '.', answer,
    'Раздели число на 100, чтобы найти 1 %. Затем умножь на нужное число процентов.', [
      total + ' ÷ 100 = ' + (total / 100) + ' (1 %).',
      (total / 100) + ' × ' + percent + ' = ' + answer + '.'
    ]);
}

export function generateTask(topic, level, rng = Math.random, variant) {
  const integer = (min, max) => min + Math.floor(rng() * (max - min + 1));
  const options = generators[topic];
  const available = topic === 'natural' ? level + 1 : Math.min(Math.max(level, 2), options.length);
  const index = variant ?? integer(0, available - 1);
  const a = integer(12, 14 + level * 10);
  const b = integer(5, 6 + level * 4);
  const c = integer(2, 4);
  return { ...options[index](a, b, c, level), topic, level };
}

export function answerType(task) {
  return task.answerType ?? (task.format === 'whole' ? 'integer' : task.format);
}

export function fractionForm(task) {
  const prompt = task.text ?? task.prompt ?? '';
  if (/несократим|сократи дробь/i.test(prompt)) return 'reduced';
  if (/неправильной дробью|(?:одной |обыкновенной )дробью|дробью[.!]?$|дробной записи/i.test(prompt)) return 'simple';
  return 'either';
}

function gcd(a, b) {
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

function parseNumber(input, type, form) {
  if (typeof input !== 'string' || input.length > 80) return null;
  const value = input.trim().replace(/^−/, '-');
  if (type === 'fraction') {
    const fraction = /^([+-]?)(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/.exec(value);
    if (!fraction) return null;
    const [, sign, wholePart, numerator, denominator] = fraction;
    const n = BigInt(numerator);
    const d = BigInt(denominator);
    if (d === 0n || (wholePart && (form !== 'either' || n >= d))) return null;
    if (form === 'reduced' && gcd(n, d) !== 1n) return null;
    const total = BigInt(wholePart ?? '0') * d + n;
    return [sign === '-' ? -total : total, d];
  }
  const compact = value.replace(/^([+-]?\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?=[,.]|$)/, grouped => grouped.replace(/\s/g, ''));
  const pattern = type === 'decimal' ? /^([+-]?\d+)(?:[,.](\d+))?$/ : /^([+-]?\d+)$/;
  const match = pattern.exec(compact);
  if (!match) return null;
  const decimalPart = match[2] ?? '';
  return [BigInt(match[1] + decimalPart), 10n ** BigInt(decimalPart.length)];
}

export function checkAnswer(input, task) {
  const type = answerType(task);
  const form = type === 'fraction' ? fractionForm(task) : undefined;
  const alternatives = task.acceptedAnswers ?? [];
  const submitted = parseNumber(input, type, form);
  if (!submitted) {
    // Some integer tasks in the bank explicitly allow a decimal spelling.
    const allowed = type === 'integer' && typeof input === 'string' && input.length <= 80 &&
      alternatives.some(answer => /[,.]/.test(String(answer)) &&
        String(answer).replace(',', '.') === input.trim().replace(',', '.'));
    return { valid: allowed, correct: allowed };
  }
  return {
    valid: true,
    correct: [task.answer, ...alternatives].some(answer => {
      const expected = parseNumber(String(answer), type, form);
      return expected !== null && submitted[0] * expected[1] === expected[0] * submitted[1];
    })
  };
}
