import { generateTask, topics as generatorTopics } from './math.js';

async function readBankFile(name) {
  const url = new URL('./data/vilenkin-5/' + name + '.json', import.meta.url);
  // Node's test runner and static hosting both use the same JSON files.
  if (globalThis.process?.versions?.node) {
    const { readFile } = await import('node:fs/promises');
    return JSON.parse(await readFile(url, 'utf8'));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('Не удалось загрузить ' + name + ': ' + response.status);
  return response.json();
}

const [toc, bank] = await Promise.all([readBankFile('toc'), readBankFile('tasks')]);
const legacyTopics = new Map(generatorTopics.map(topic => [topic.id, topic]));
const sectionColors = ['violet', 'mint', 'peach', 'blue', 'pink', 'violet', 'mint'];

const paragraphTopics = new Set(toc.volumes.flatMap(volume => volume.chapters.flatMap(chapter =>
  chapter.sections.flatMap(section => section.paragraphs.map(paragraph => paragraph.topic)))));
const crossTopics = toc.crossTopics.filter(({ id }) => !paragraphTopics.has(id));

export const volumes = toc.volumes.map(volume => ({
  ...volume,
  chapters: volume.chapters.map(chapter => ({
    ...chapter,
    sections: chapter.sections.map(section => ({
      ...section,
      topics: section.paragraphs.flatMap(paragraph => {
        const color = sectionColors[section.number - 1];
        const entries = [{
          id: paragraph.topic, title: paragraph.title, paragraph: paragraph.number,
          color: legacyTopics.get(paragraph.topic)?.color ?? color,
          icon: legacyTopics.get(paragraph.topic)?.icon ?? '§' + paragraph.number
        }];
        for (const crossTopic of crossTopics) {
          if (crossTopic.paragraphs.at(-1) !== paragraph.number) continue;
          entries.push({
            ...legacyTopics.get(crossTopic.id), title: crossTopic.title,
            detail: 'Пункты ' + crossTopic.paragraphs.join(', ')
          });
        }
        return entries;
      })
    }))
  }))
}));

export const topics = volumes.flatMap(volume => volume.chapters.flatMap(chapter =>
  chapter.sections.flatMap(section => section.topics)));

const tasksByTopic = new Map(topics.map(({ id }) => [id, [[], [], []]]));
for (const { text, solution, ...task } of bank) {
  tasksByTopic.get(task.topic)[task.level - 1].push({ ...task, prompt: text, steps: solution });
}

const scopedGenerators = {
  natural: ['natural', [0]],
  subtraction: ['natural', [1]],
  multiplication: ['natural', [2]],
  division: ['natural', [3]],
  fractions: ['fractions', [0, 1]],
  'part-of-whole': ['fractions', [2]],
  decimals: ['decimals', [0, 1]],
  'decimal-times-integer': ['decimals', [2]],
  geometry: ['geometry', [1, 2]]
};

function makeGeneratedTask(topic, level, rng) {
  const scoped = scopedGenerators[topic];
  if (!scoped) return generateTask(topic, level, rng);
  const [generatorId, variants] = scoped;
  const variant = variants[Math.floor(rng() * variants.length)];
  return { ...generateTask(generatorId, level, rng, variant), topic };
}

export function practiceTasks(topic, level, count, rng = Math.random) {
  const candidates = [...tasksByTopic.get(topic)[level - 1]];
  const hasGenerator = legacyTopics.has(topic) || Object.hasOwn(scopedGenerators, topic);
  const tasks = [];
  while (tasks.length < count) {
    if (hasGenerator && tasks.length % 2 === 1) {
      let task = makeGeneratedTask(topic, level, rng);
      for (let retry = 0; retry < 5 && tasks.some(previous => previous.prompt === task.prompt); retry++) {
        task = makeGeneratedTask(topic, level, rng);
      }
      tasks.push(task);
    } else {
      const [task] = candidates.splice(Math.floor(rng() * candidates.length), 1);
      tasks.push(task);
    }
  }
  return tasks;
}
