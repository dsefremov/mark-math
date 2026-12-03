import { answerType, checkAnswer, fractionForm } from './math.js';
import { topics, volumes } from './bank.js';
import { openTheory } from './theory.js';
import {
  advanceSession, diagnosisSize, loadProgress, maxLevel, recordAnswer, reviewTopics,
  roundSize, saveProgress, startSession, topicPerformance, topicStatus
} from './progress.js';

const app = document.querySelector('#app');
const warning = document.querySelector('#storage-warning');
let storage;
try {
  storage = window.localStorage;
} catch {
  // The game can still run when browser settings block access to local storage.
}
const progress = loadProgress(storage);
const topicById = Object.fromEntries(topics.map(topic => [topic.id, topic]));
const modes = { diagnosis: 'Диагностика', practice: 'Тренировка', review: 'Повторение' };
const activityNames = { diagnosis: 'диагностику', practice: 'тренировку', review: 'повторение' };
const levels = ['Разминка', 'Практика', 'Вызов'];
const formats = {
  integer: 'Введи целое число.',
  decimal: 'Введи число с запятой или точкой.',
  fraction: 'Запиши дробь (2/5) или смешанное число (1 2/5).'
};

let page = progress.session && progress.session.index < progress.session.tasks.length ? 'exercise' : 'home';
let selectedTopic = null;
const groupState = new Map();

function escapeHtml(value) {
  return String(value).replace(/[&<>]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]);
}

function answerHelp(task, type) {
  if (type !== 'fraction') return formats[type];
  const form = fractionForm(task);
  if (form === 'reduced') return 'Запиши несократимую дробь через косую черту, например 2/5.';
  if (form === 'simple') return 'Запиши ответ одной дробью, например 7/5.';
  return formats.fraction;
}

function theoryButton(topic, className = 'text-button') {
  return `<button type="button" class="${className}" data-action="theory" data-topic="${topic.id}" aria-haspopup="dialog">Теория</button>`;
}

function topicCard(topic, diagnosed) {
  return `<article class="card topic-card">
    <button type="button" class="topic-card-main" data-action="topic" data-topic="${topic.id}">
      <span class="topic-top"><span class="topic-icon ${topic.color}" aria-hidden="true">${topic.icon}</span>
      ${diagnosed ? badge(progress.topics[topic.id]) : ''}</span>
      <strong>${escapeHtml(topic.title)}</strong>
      ${topic.detail ? '<span class="topic-detail">' + escapeHtml(topic.detail) + '</span>' : ''}
    </button>
    ${theoryButton(topic)}
  </article>`;
}

function topicMap(diagnosed) {
  const expandFirstSection = window.matchMedia('(min-width: 761px)').matches;
  return volumes.map(volume => `<section class="book-part">
    <h3>Часть ${volume.part}</h3>
    ${volume.chapters.map(chapter => {
      const chapterKey = 'chapter-' + chapter.number;
      const open = groupState.get(chapterKey) ?? true;
      return `<details class="book-chapter" data-group="${chapterKey}" ${open ? 'open' : ''}>
        <summary>Глава ${chapter.number}. ${escapeHtml(chapter.title)}</summary>
        ${chapter.sections.map(section => {
          const sectionKey = 'section-' + section.number;
          const open = groupState.get(sectionKey) ?? (expandFirstSection && section.number === 1);
          return `<details class="book-section" data-group="${sectionKey}" ${open ? 'open' : ''}>
            <summary><span>§ ${section.number}. ${escapeHtml(section.title)}</span><span class="section-count">${section.topics.length}</span></summary>
            <div class="topic-grid">${section.topics.map(topic => topicCard(topic, diagnosed)).join('')}</div>
          </details>`;
        }).join('')}
      </details>`;
    }).join('')}
  </section>`).join('');
}

function persist() {
  warning.hidden = saveProgress(storage, progress);
}

function badge(stats) {
  const { color, text } = topicStatus(stats);
  return `<span class="badge ${color}">${text}</span>`;
}

function metrics() {
  return `<div class="metrics">
    <div><span class="metric-icon violet" aria-hidden="true">✦</span><strong>${progress.points}</strong><span>Очки</span></div>
    <div><span class="metric-icon peach" aria-hidden="true">×</span><strong>${progress.streak}</strong><span>Серия</span></div>
    <div><span class="metric-icon mint" aria-hidden="true">★</span><strong>${progress.bestStreak}</strong><span>Рекорд</span></div>
  </div>`;
}

function home() {
  const { session, diagnosed } = progress;
  const inFlight = session && session.index < session.tasks.length;
  const review = reviewTopics(progress);
  const reviewCount = review.length;
  const secure = topics.filter(topic => topicStatus(progress.topics[topic.id]).color === 'green').length;
  return `<div class="dashboard">
    <section class="hero">
      <div class="hero-content">
        <p class="eyebrow">ТРЕНАЖЁР · 5 КЛАСС</p>
        <h1>${diagnosed ? 'Выбери тему' : 'Твоя карта<br>математики'}</h1>
        <p>${diagnosed ? 'Решай задания, проходи уровни и возвращайся к темам, в которых были ошибки.'
          : 'Реши по два задания на каждую из восьми тем диагностики и открой всю карту учебника.'}</p>
        ${inFlight ? '<button class="button hero-button" data-action="resume">Продолжить ' + activityNames[session.mode] + '</button>'
          : diagnosed ? '<a class="button hero-button" href="#topics">К карте тем</a>'
          : '<button class="button hero-button" data-action="diagnosis">Начать диагностику</button>'}
        ${!diagnosed ? `<span class="hero-meta">${diagnosisSize} заданий · Можно сделать перерыв</span>` : ''}
      </div>
      <div class="hero-art" aria-hidden="true">
        <span class="orbit first"></span><span class="orbit second"></span>
        <span class="math-tile tile-one">½</span><span class="math-tile tile-two">×</span>
        <span class="math-tile tile-three">%</span><span class="math-tile tile-four">+</span>
        <span class="art-star">✦</span>
      </div>
    </section>
    <aside class="card overview">
      <h2>Мой прогресс</h2>
      ${metrics()}
      <div class="overview-bottom">
        <div><strong>${secure} из ${topics.length}</strong><span>тем освоено уверенно</span></div>
        <progress value="${secure}" max="${topics.length}" aria-label="Тем освоено уверенно"></progress>
      </div>
    </aside>
  </div>
  <section class="topics-section" id="topics">
    <div class="section-heading">
      <div><h2>Карта тем</h2><p>${diagnosed ? 'Цвет показывает результат последних ответов по теме.' : 'Выбери тему и начни с уровня 1. Диагностика поможет найти пробелы.'}</p></div>
      ${diagnosed ? `<button class="button secondary" data-action="review" ${reviewCount ? '' : 'disabled'}>
        ${reviewCount ? 'Повторить темы (' + reviewCount + ')' : 'Все ошибки разобраны'}</button>` : ''}
    </div>
    <div class="book-map">${topicMap(diagnosed)}</div>
  </section>`;
}

function topicScreen() {
  const topic = topicById[selectedTopic];
  const stats = progress.topics[topic.id];
  return `<section class="narrow">
    <button class="text-button" data-action="home">К карте тем</button>
    <div class="card panel">
      <div class="topic-top"><span class="topic-icon ${topic.color}" aria-hidden="true">${topic.icon}</span>${badge(stats)}</div>
      <h1>${escapeHtml(topic.title)}</h1>
      <p class="muted">${roundSize} заданий на уровень. Следующий откроется после четырёх верных ответов.</p>
      ${theoryButton(topic, 'button secondary level-theory')}
      <div class="level-list">${levels.map((name, index) => {
        const level = index + 1;
        const locked = level > stats.unlocked;
        const session = progress.session;
        const resume = session?.mode === 'practice' && session.topic === topic.id &&
          session.level === level && session.index < session.tasks.length;
        return `<div class="level"><div><strong>${level}. ${name}</strong><span>${locked ? 'Закрыт' : level <= stats.mastered ? 'Пройден' : 'Открыт'}</span></div>
        <button class="button ${locked ? 'secondary' : 'primary'}" data-action="${resume ? 'resume' : 'practice'}"
          data-level="${level}" aria-label="${resume ? 'Продолжить' : 'Начать'} уровень ${level}: ${name}" ${locked ? 'disabled' : ''}>
          ${locked ? 'Закрыт' : resume ? 'Продолжить' : 'Играть'}</button></div>`;
      }).join('')}</div>
    </div>
  </section>`;
}

function exercise() {
  const session = progress.session;
  const task = session.tasks[session.index];
  const topic = topicById[task.topic];
  const answered = session.answers.length > session.index;
  const correct = session.answers[session.index];
  const isDiagnosis = session.mode === 'diagnosis';
  const type = answerType(task);
  const shownSolution = session.solutionShown;
  return `<section class="narrow">
    <button class="text-button" data-action="home">${isDiagnosis ? 'Сделать перерыв' : 'К карте тем'}</button>
    <div class="card panel exercise">
      <div class="exercise-top"><span>${modes[session.mode]}${session.mode === 'practice' ? ' · Уровень ' + session.level : ''}</span>
        <span>Задание ${session.index + 1} из ${session.tasks.length}</span></div>
      <progress value="${session.answers.length}" max="${session.tasks.length}" aria-label="Выполнено заданий"></progress>
      <div class="exercise-topic"><span class="topic-icon ${topic.color}" aria-hidden="true">${topic.icon}</span>
        <span class="exercise-topic-title">${escapeHtml(topic.title)}</span>
        ${task.id ? '<span class="task-source">Банк задач</span>' : ''}
        ${theoryButton(topic, 'button secondary')}
      </div>
      <h1 class="prompt ${task.prompt.length > 50 ? 'word-prompt' : ''}">${escapeHtml(task.prompt)}</h1>
      ${answered ? `<div class="feedback ${correct ? 'success' : 'mistake'}" tabindex="-1" id="feedback">
        <strong>${shownSolution ? 'Решение' : correct ? 'Верно!' : 'Разберём решение'}</strong>
        <p>Ответ: ${escapeHtml(task.answer)}${task.unit ? ' ' + escapeHtml(task.unit) : ''}.</p>
        <ol>${task.steps.map(step => '<li>' + escapeHtml(step) + '</li>').join('')}</ol>
      </div><button class="button primary" data-action="next">${session.index + 1 === session.tasks.length ? 'Посмотреть результат' : 'Следующее задание'}</button>`
      : `<form id="answer-form" novalidate>
        <label for="answer">Твой ответ${task.unit ? ' (' + task.unit + ')' : ''}</label>
        <div class="answer-row"><input id="answer" name="answer" type="text"
          inputmode="${type === 'integer' ? 'numeric' : type === 'decimal' ? 'decimal' : 'text'}"
          autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80"
          aria-describedby="answer-format answer-error" placeholder="${type === 'fraction' ? 'Например, 2/5' : 'Введи число'}">
          <button type="submit" class="button primary">Проверить</button></div>
        <p id="answer-format" class="field-help">${answerHelp(task, type)}</p>
        <p id="answer-error" class="field-error" role="alert" hidden></p>
      </form>
      <div id="hint-box" ${session.hint ? '' : 'hidden'} class="feedback hint"><strong>Подсказка</strong><p>${escapeHtml(task.hint)}</p></div>
      ${isDiagnosis ? '<button class="text-button" data-action="skip">Пропустить задание</button>'
        : `<button class="text-button" data-action="hint" aria-expanded="${session.hint}" aria-controls="hint-box">${session.hint ? 'Скрыть подсказку' : 'Показать подсказку'}</button>
           <button class="text-button" data-action="solution">Показать решение</button>`}`}
    </div>
  </section>`;
}

function result() {
  const session = progress.session;
  const correct = session.answers.filter(Boolean).length;
  const reviewCount = reviewTopics(progress).length;
  const message = {
    diagnosis: 'Карта тем открыта. На ней видно, что уже получается и где нужна практика.',
    review: reviewCount ? 'Темы, в которых ещё есть ошибки, доступны для следующего повторения.' : 'Все темы из списка повторения закреплены.',
    practice: correct >= 4 ? (session.level === maxLevel ? 'Все уровни темы пройдены!' : 'Следующий уровень доступен.')
      : 'Чтобы пройти уровень, реши верно хотя бы четыре задания из пяти.'
  };
  return `<section class="narrow card panel result">
    <span class="topic-icon violet" aria-hidden="true">✦</span>
    <h1>${modes[session.mode]} ${session.mode === 'review' ? 'завершено' : 'завершена'}</h1>
    <p class="result-score">${correct} из ${session.tasks.length}</p>
    <p>верных ответов</p>
    <p class="muted">${message[session.mode]}</p>
    <div class="result-actions"><button class="button primary" data-action="home">К карте тем</button>
      ${session.mode === 'practice' ? '<button class="button secondary" data-action="topic" data-topic="' + session.topic + '">К уровням темы</button>' : ''}
    </div>
  </section>`;
}

const percentFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const taskPlural = new Intl.PluralRules('ru-RU');

function accuracyLabel(percent) {
  // Keep the displayed value in the same color band as the exact ratio.
  return percent === null ? 'Не начато' : percentFormat.format(Math.floor(percent * 10) / 10) + '%';
}

function taskCount(total) {
  const word = { one: 'задача', few: 'задачи', many: 'задач' }[taskPlural.select(total)];
  return total.toLocaleString('ru-RU') + ' ' + word;
}

function performanceRow({ title, paragraph, detail, total, percent, color }) {
  return `<li class="performance-row" data-accuracy="${color}">
    <div class="performance-topic">
      <span class="performance-topic-ref">${paragraph ? 'Пункт ' + paragraph : escapeHtml(detail)}</span>
      <strong>${escapeHtml(title)}</strong>
    </div>
    <div class="performance-values">
      <div class="performance-bar" aria-hidden="true"><span style="width: ${percent ?? 0}%"></span></div>
      <span class="badge ${color}">${accuracyLabel(percent)}</span>
      <span class="performance-task-count">${taskCount(total)}</span>
    </div>
  </li>`;
}

function performanceChart() {
  const chapters = topicPerformance(progress);
  return `<section class="card panel performance" aria-labelledby="performance-heading">
    <h2 id="performance-heading">Успеваемость по темам</h2>
    <p class="muted">Доля верных ответов за всё время. Пропуски учитываются как ошибки.</p>
    <ul class="performance-legend" aria-label="Цветовая шкала">
      <li data-accuracy="red">Менее 50%</li>
      <li data-accuracy="yellow">50–79,9%</li>
      <li data-accuracy="green">От 80%</li>
      <li data-accuracy="neutral">Не начато</li>
    </ul>
    ${chapters.every(chapter => chapter.total === 0) ? `<p class="performance-empty">
      Здесь появятся результаты после первого задания. Пока все темы отмечены как «Не начато».
    </p>` : ''}
    <div class="performance-chapters">
      ${chapters.map(chapter => {
        const key = 'performance-chapter-' + chapter.number;
        const open = groupState.get(key) ?? chapter.number === 1;
        return `<details class="performance-chapter" data-group="${key}" ${open ? 'open' : ''}>
          <summary class="performance-chapter-summary" data-accuracy="${chapter.color}">
            <svg class="performance-ring" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
              <circle cx="20" cy="20" r="16"></circle>
              <circle cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="${chapter.percent ?? 0} 100"
                transform="rotate(-90 20 20)"></circle>
            </svg>
            <span class="performance-chapter-title">
              <span class="performance-topic-ref">Глава ${chapter.number}</span>
              <strong>${escapeHtml(chapter.title)}</strong>
              <span class="performance-coverage">Начато ${chapter.started} из ${chapter.topicCount} тем</span>
            </span>
            <span class="performance-chapter-score">
              <span class="badge ${chapter.color}">${accuracyLabel(chapter.percent)}</span>
              <span class="performance-task-count">${taskCount(chapter.total)}</span>
            </span>
          </summary>
          ${chapter.sections.map(section => {
            const key = 'performance-section-' + section.number;
            const open = groupState.get(key) ?? section === chapter.sections[0];
            return `<details class="performance-section" data-group="${key}" ${open ? 'open' : ''}>
              <summary>§ ${section.number}. ${escapeHtml(section.title)}</summary>
              <ul class="performance-rows">${section.topics.map(performanceRow).join('')}</ul>
            </details>`;
          }).join('')}
        </details>`;
      }).join('')}
    </div>
  </section>`;
}

function parent() {
  const rows = [...topics].sort((a, b) => progress.topics[b.id].toReview - progress.topics[a.id].toReview ||
    progress.topics[a.id].recent.filter(Boolean).length / (progress.topics[a.id].recent.length || 1) -
    progress.topics[b.id].recent.filter(Boolean).length / (progress.topics[b.id].recent.length || 1));
  const review = reviewTopics(progress);
  return `<section class="card panel parent-intro">
    <p class="eyebrow">ПРОГРЕСС УЧЕНИКА</p><h1>Статистика для родителя</h1>
    <p class="muted">Успеваемость по учебнику, результаты диагностики и темы для повторения.</p>
    ${metrics()}
  </section>
  ${performanceChart()}
  <section class="card panel parent-topics">
    <h2>Повторение и диагностика</h2>
    <p class="muted">${review.length ? 'Стоит повторить: ' + review.map(topic => escapeHtml(topic.title.toLowerCase())).join(', ') + '.'
      : progress.diagnosed ? 'Сейчас тем для повторения нет.' : 'Пробелы станут видны по мере прохождения диагностики.'}</p>
    <details class="parent-details" data-group="parent-details" ${groupState.get('parent-details') ? 'open' : ''}>
      <summary>Подробная статистика по темам</summary>
      <div class="parent-list">${rows.map(topic => {
        const stats = progress.topics[topic.id];
        return `<article class="parent-row">
          <div><h3>${escapeHtml(topic.title)}</h3>${badge(stats)}</div>
          <dl><div><dt>Диагностика</dt><dd>${stats.diagnostic.length ? stats.diagnostic.filter(Boolean).length + ' из ' + stats.diagnostic.length : '—'}</dd></div>
          <div><dt>Последние ответы</dt><dd>${stats.recent.length ? stats.recent.filter(Boolean).length + ' из ' + stats.recent.length : '—'}</dd></div>
          <div><dt>Всего верно</dt><dd>${stats.total ? stats.correct + ' из ' + stats.total : '—'}</dd></div>
          <div><dt>Ошибки всего</dt><dd>${stats.total ? stats.total - stats.correct : '—'}</dd></div></dl>
        </article>`;
      }).join('')}</div>
    </details>
  </section>`;
}

function render(focus = true) {
  const screens = { home, exercise, result, topic: topicScreen, parent };
  for (const group of app.querySelectorAll('details[data-group]')) {
    groupState.set(group.dataset.group, group.open);
  }
  app.innerHTML = screens[page]();
  for (const button of document.querySelectorAll('[data-nav]')) {
    if ((page === 'parent' ? 'parent' : 'home') === button.dataset.nav) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  if (focus) {
    const target = document.querySelector('#feedback') || app.querySelector('h1');
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function openSession(mode, topic, level) {
  startSession(progress, mode, topic, level);
  page = 'exercise';
  persist();
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const { action, topic, level } = button.dataset;
  switch (action) {
    case 'theory':
      openTheory(topicById[topic]);
      return;
    case 'home':
    case 'parent':
      page = action;
      break;
    case 'topic':
      selectedTopic = topic;
      page = 'topic';
      break;
    case 'resume':
      page = 'exercise';
      break;
    case 'diagnosis':
    case 'review':
      openSession(action);
      break;
    case 'practice':
      openSession('practice', selectedTopic, Number(level));
      break;
    case 'hint': {
      const box = document.querySelector('#hint-box');
      box.hidden = !box.hidden;
      if (!box.hidden) {
        progress.session.hint = true;
        persist();
      }
      button.setAttribute('aria-expanded', String(!box.hidden));
      button.textContent = box.hidden ? 'Показать подсказку' : 'Скрыть подсказку';
      return;
    }
    case 'solution':
      progress.session.solutionShown = true;
      recordAnswer(progress, false);
      persist();
      break;
    case 'skip':
      recordAnswer(progress, false);
      persist();
      break;
    case 'next':
      advanceSession(progress);
      if (progress.session.index === progress.session.tasks.length) page = 'result';
      persist();
      break;
    default:
      return;
  }
  render();
});

app.addEventListener('submit', event => {
  event.preventDefault();
  const field = event.target.elements.answer;
  const session = progress.session;
  const task = session.tasks[session.index];
  const result = checkAnswer(field.value, task);
  if (!result.valid) {
    const error = document.querySelector('#answer-error');
    error.hidden = false;
    error.textContent = field.value.trim() ? answerHelp(task, answerType(task)) : 'Сначала введи ответ.';
    field.setAttribute('aria-invalid', 'true');
    field.focus();
    return;
  }
  recordAnswer(progress, result.correct);
  persist();
  render();
});

render(false);
