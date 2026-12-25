import { cases } from '../data.js';

export const STORAGE_KEY = 'nodepec:challenges:v2';
export const keyFor = (caseId, chapterId) => `${caseId}/${chapterId}`;
const chapterMap = new Map(cases.flatMap(file => file.chapters.map(chapter => [keyFor(file.id, chapter.id), chapter])));

// Narrative chapter numbers are independent of a record's position among interludes.
export function recordInfo(record) {
  const chapter = /^Chapter\s+(\d+)(?:\s*[–—-]\s*(.+))?$/i.exec(record.kicker);
  if (chapter) {
    const number = Number(chapter[1]);
    return { type: 'chapter', number, label: `Chapter ${number}`, category: chapter[2] || 'Case chapter', title: `Chapter ${number} — ${record.title}`, marker: String(number).padStart(2, '0'), noteLabel: `CH ${String(number).padStart(2, '0')}` };
  }
  const type = record.kicker === 'Interlude' ? 'interlude' : record.kicker === 'Epilogue' ? 'epilogue' : ['Next Case', 'Coming Soon'].includes(record.kicker) ? 'preview' : record.kicker === 'Clue' ? 'clue' : 'status';
  const marker = { interlude: '—', epilogue: 'E', preview: '↗', clue: '?', status: '·' }[type];
  return { type, number: null, label: record.kicker, category: record.kicker, title: record.title, marker, noteLabel: `RECORD ${String(record.number).padStart(2, '0')}` };
}

export function navigationTitle(record) {
  const info = recordInfo(record);
  return info.type === 'chapter' ? info.title : `${info.label}: ${record.title}`;
}

export function emptyState() { return { last: null, notes: {}, reviewed: [], hints: {} }; }

export function normaliseState(input) {
  const result = emptyState();
  if (!input || typeof input !== 'object') return result;
  if (typeof input.last === 'string' && chapterMap.has(input.last)) result.last = input.last;
  if (Array.isArray(input.reviewed)) result.reviewed = [...new Set(input.reviewed.filter(key => typeof key === 'string' && chapterMap.has(key)))];
  for (const [key, chapter] of chapterMap) {
    if (typeof input.notes?.[key] === 'string') result.notes[key] = input.notes[key].slice(0, 12000);
    const count = input.hints?.[key];
    if (Number.isInteger(count) && count > 0) result.hints[key] = Math.min(count, chapter.hints.length);
  }
  return result;
}

export function parseRoute(hash) {
  const match = /^#\/case\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(hash);
  if (!match) return null;
  const file = cases.find(item => item.id === match[1]);
  const chapter = file?.chapters.find(item => item.id === match[2]);
  return file && chapter ? { file, chapter } : null;
}

export function notebookMarkdown(state) {
  const output = ['# The Challenges — field notes', '', 'Reviewed means marked by the reader; it is not a verified puzzle solution.', ''];
  for (const file of cases) {
    output.push(`## ${file.title}`, '');
    for (const chapter of file.chapters) {
      const key = keyFor(file.id, chapter.id);
      if (!state.notes[key] && !state.reviewed.includes(key)) continue;
      output.push(`### ${navigationTitle(chapter)}`, '', `- Record: ${chapter.number} of ${file.chapters.length}`, `- Reviewed: ${state.reviewed.includes(key) ? 'yes' : 'no'}`, `- Hints revealed: ${state.hints[key] ?? 0}/${chapter.hints.length}`, '', state.notes[key] ?? '', '');
    }
  }
  return output.join('\n');
}
