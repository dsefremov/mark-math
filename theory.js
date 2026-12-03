const dialog = document.querySelector('#theory-dialog');
const title = document.querySelector('#theory-title');
const body = document.querySelector('#theory-body');
const mathNamespace = 'http://www.w3.org/1998/Math/MathML';
let theoryRequest;

function loadTheory() {
  theoryRequest ??= fetch(new URL('./data/vilenkin-5/theory.json', import.meta.url))
    .then(response => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    })
    .catch(error => {
      theoryRequest = undefined;
      throw error;
    });
  return theoryRequest;
}

function mathFraction(numerator, denominator) {
  const math = document.createElementNS(mathNamespace, 'math');
  const fraction = document.createElementNS(mathNamespace, 'mfrac');
  for (const number of [numerator, denominator]) {
    const digit = document.createElementNS(mathNamespace, 'mn');
    digit.textContent = number;
    fraction.append(digit);
  }
  math.append(fraction);
  return math;
}

function appendText(element, content) {
  let offset = 0;
  for (const match of content.matchAll(/\b(\d+)\/(\d+)\b/g)) {
    const [text, numerator, denominator] = match;
    element.append(content.slice(offset, match.index), mathFraction(numerator, denominator));
    offset = match.index + text.length;
  }
  element.append(content.slice(offset));
  return element;
}

function textElement(tag, content) {
  return appendText(document.createElement(tag), content);
}

function theoryList(tag, items) {
  const list = document.createElement(tag);
  list.append(...items.map(item => textElement('li', item)));
  return list;
}

export async function openTheory(topic) {
  const content = document.createElement('div');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = 'Загружаем теорию…';
  content.append(status);
  title.textContent = topic.title;
  body.replaceChildren(content);
  dialog.showModal();
  body.scrollTop = 0;

  try {
    const { summary, steps, examples, mistakes } = (await loadTheory())[topic.id];
    content.replaceChildren(
      textElement('p', summary),
      textElement('h3', 'Как решать'),
      theoryList('ol', steps),
      textElement('h3', examples.length === 1 ? 'Пример' : 'Примеры'),
      theoryList('ul', examples),
      textElement('h3', 'Типичные ошибки'),
      textElement('p', mistakes)
    );
  } catch {
    status.textContent = 'Не удалось загрузить теорию. Закрой окно и попробуй открыть его снова.';
  }
}
