import { generateTask, topics } from './math.js';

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
    if (saved?.version === 1 && topics.every(topic => Array.isArray(saved.topics?.[topic.id]?.recent))) {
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

export function reviewTopics(progress) {
  return topics.filter(topic => progress.topics[topic.id].toReview > 0);
}

function practiceTasks(topic, level, count) {
  const tasks = [];
  while (tasks.length < count) {
    let task = generateTask(topic, level);
    for (let retry = 0; retry < 5 && tasks.some(previous => previous.prompt === task.prompt); retry++) {
      task = generateTask(topic, level);
    }
    tasks.push(task);
  }
  return tasks;
}

export function startSession(progress, mode, topic, level = 1) {
  let tasks;
  if (mode === 'diagnosis') {
    tasks = topics.flatMap(({ id }) => [0, 1].map(variant => generateTask(id, 1, Math.random, variant)));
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
  if (session.index < session.tasks.length) return;

  if (session.mode === 'diagnosis') progress.diagnosed = true;
  if (session.mode === 'practice' && session.answers.filter(Boolean).length >= 4) {
    const stats = progress.topics[session.topic];
    stats.mastered = Math.max(stats.mastered, session.level);
    stats.unlocked = Math.min(maxLevel, stats.mastered + 1);
  }
}
