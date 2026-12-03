import { generateTask, topics as diagnosticTopics } from './math.js';
import { practiceTasks, topics, volumes } from './bank.js';

export const diagnosisSize = diagnosticTopics.length * 2;

const storageKey = 'mark-math-v1';
export const roundSize = 5;
export const maxLevel = 3;

const topicProgress = () => ({
  total: 0, correct: 0, recent: [], diagnostic: [], unlocked: 1, mastered: 0, toReview: 0
});

export function freshProgress() {
  return {
    version: 1, diagnosed: false, points: 0, streak: 0, bestStreak: 0,
    topics: Object.fromEntries(topics.map(topic => [topic.id, topicProgress()])),
    session: null
  };
}

export function loadProgress(storage) {
  try {
    const saved = JSON.parse(storage.getItem(storageKey));
    if (saved?.version === 1 && diagnosticTopics.every(topic => Array.isArray(saved.topics?.[topic.id]?.recent))) {
      for (const { id } of topics) saved.topics[id] ??= topicProgress();
      return saved;
    }
  } catch {
    // A blocked or malformed local save is treated as a fresh game.
  }
  return freshProgress();
}

export function saveProgress(storage, progress) {
  try {
    storage.setItem(storageKey, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function topicStatus(stats) {
  if (stats.recent.length === 0) return { color: 'neutral', text: 'Нет ответов' };
  const accuracy = stats.recent.filter(Boolean).length / stats.recent.length;
  if (accuracy >= 0.8) return { color: 'green', text: 'Уверенно' };
  if (accuracy >= 0.5) return { color: 'yellow', text: 'Закрепить' };
  return { color: 'red', text: 'Нужно повторить' };
}

function performance(total, correct) {
  const percent = total ? (correct * 100) / total : null;
  const color = percent === null ? 'neutral' : percent >= 80 ? 'green' : percent >= 50 ? 'yellow' : 'red';
  return { total, correct, percent, color };
}

export function topicPerformance(progress) {
  return volumes.flatMap(volume => volume.chapters.map(({ number, title, sections }) => {
    let total = 0;
    let correct = 0;
    let started = 0;
    let topicCount = 0;
    const groups = sections.map(section => ({
      number: section.number,
      title: section.title,
      topics: section.topics.map(({ id, title, paragraph, detail }) => {
        const stats = progress.topics?.[id];
        const result = performance(stats?.total ?? 0, stats?.correct ?? 0);
        total += result.total;
        correct += result.correct;
        started += Number(result.total > 0);
        topicCount++;
        return { id, title, paragraph, detail, ...result };
      })
    }));
    return { number, title, sections: groups, started, topicCount, ...performance(total, correct) };
  }));
}

export function reviewTopics(progress) {
  return topics.filter(topic => progress.topics[topic.id].toReview > 0);
}

export function startSession(progress, mode, topic, level = 1) {
  let tasks;
  if (mode === 'diagnosis') {
    tasks = diagnosticTopics.flatMap(({ id }) => [0, 1].map(variant => generateTask(id, 1, Math.random, variant)));
  } else if (mode === 'review') {
    tasks = reviewTopics(progress).flatMap(({ id }) => practiceTasks(id, 1, progress.topics[id].toReview));
  } else {
    tasks = practiceTasks(topic, level, roundSize);
  }
  progress.session = { mode, topic: topic ?? null, level, tasks, answers: [], index: 0, hint: false };
}

export function recordAnswer(progress, correct) {
  const session = progress.session;
  if (!session || session.index !== session.answers.length || !session.tasks[session.index]) return;
  const stats = progress.topics[session.tasks[session.index].topic];
  session.answers.push(correct);
  stats.total++;
  stats.correct += Number(correct);
  stats.recent = [...stats.recent, correct].slice(-5);
  if (session.mode === 'diagnosis') stats.diagnostic.push(correct);

  if (correct) {
    if (session.mode !== 'diagnosis' && !session.hint) stats.toReview = Math.max(0, stats.toReview - 1);
    progress.streak++;
    progress.bestStreak = Math.max(progress.bestStreak, progress.streak);
    progress.points += 10 + Math.min(progress.streak - 1, 5) * 2;
  } else {
    stats.toReview = 2;
    progress.streak = 0;
  }
}

export function advanceSession(progress) {
  const session = progress.session;
  if (!session || session.answers.length !== session.index + 1) return;
  session.index++;
  session.hint = false;
  delete session.solutionShown;
  if (session.index < session.tasks.length) return;

  if (session.mode === 'diagnosis') progress.diagnosed = true;
  if (session.mode === 'practice' && session.answers.filter(Boolean).length >= 4) {
    const stats = progress.topics[session.topic];
    stats.mastered = Math.max(stats.mastered, session.level);
    stats.unlocked = Math.min(maxLevel, stats.mastered + 1);
  }
}
