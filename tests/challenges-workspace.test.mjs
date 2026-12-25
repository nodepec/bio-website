import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cases } from '../challenges/data.js';
import { normaliseState, emptyState, parseRoute, notebookMarkdown, recordInfo, navigationTitle } from '../challenges/lib/workspace.js';

test('routes resolve actual case chapters and reject unknown records', () => {
  assert.equal(parseRoute('#/case/mission-log/the-brief').chapter.title, 'The Brief');
  assert.equal(parseRoute('#/case/handler/briefing').file.status, 'preview');
  for (const hash of ['#/', '#/case/mission-log/missing', '#/case/missing/the-brief', '#/case/__proto__/constructor']) assert.equal(parseRoute(hash), null);
});

test('saved state is bounded, validated, and deduplicated', () => {
  const key = 'mission-log/ping-from-the-field';
  const state = normaliseState({ last: key, reviewed: [key, key, 'fake'], notes: { [key]: 'a'.repeat(13000), fake: 'ignore' }, hints: { [key]: 100 } });
  assert.deepEqual(state.reviewed, [key]);
  assert.equal(state.notes[key].length, 12000);
  assert.equal(state.notes.fake, undefined);
  assert.equal(state.hints[key], 3);
  assert.equal(state.last, key);
  assert.deepEqual(normaliseState(null), emptyState());
  assert.deepEqual(normaliseState({ last: 'fake', hints: { [key]: -1 } }), emptyState());
});

test('notebooks keep literal user text, separate chapters, and export review status honestly', () => {
  const state = normaliseState({ notes: { 'mission-log/the-brief': '<script>alert(1)</script>', 'accomplices/fragment-a': 'rail fence?' }, reviewed: ['mission-log/the-brief'] });
  assert.equal(state.notes['mission-log/the-brief'], '<script>alert(1)</script>');
  const output = notebookMarkdown(state);
  assert.match(output, /not a verified puzzle solution/);
  assert.match(output, /The Brief[\s\S]*Reviewed: yes/);
  assert.match(output, /Fragment A[\s\S]*rail fence\?/);
  assert.ok(output.includes('<script>alert(1)</script>'));
  assert.equal(cases.find(file => file.id === 'handler').status, 'preview');
});

test('chapter titles use narrative numbering while interludes remain unnumbered', () => {
  const file = cases.find(file => file.id === 'accomplices');
  const fragment = file.chapters.find(record => record.id === 'fragment-a');
  const interlude = file.chapters.find(record => record.id === 'ops-channel-night-shift');
  assert.equal(fragment.number, 3, 'record position is preserved for navigation and saved notes');
  assert.equal(recordInfo(fragment).number, 2);
  assert.equal(recordInfo(fragment).title, 'Chapter 2 — Fragment A');
  assert.equal(recordInfo(fragment).marker, '02');
  assert.equal(recordInfo(fragment).noteLabel, 'CH 02');
  assert.equal(recordInfo(interlude).number, null);
  assert.equal(recordInfo(interlude).marker, '—');
  assert.equal(recordInfo(interlude).noteLabel, 'RECORD 02');
  assert.equal(navigationTitle(interlude), 'Interlude: Ops Channel — Night Shift');
  assert.deepEqual(file.chapters.map(recordInfo).filter(info => info.type === 'chapter').map(info => info.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('exports distinguish chapter titles, record positions, epilogues and previews', () => {
  const state = normaliseState({ notes: { 'accomplices/fragment-a': 'saved fragment note', 'accomplices/ops-channel-night-shift': 'saved interlude note' } });
  const output = notebookMarkdown(state);
  assert.match(output, /### Chapter 2 — Fragment A\n\n- Record: 3 of 16/);
  assert.match(output, /### Interlude: Ops Channel — Night Shift\n\n- Record: 2 of 16/);
  assert.ok(!output.includes('### 3. Fragment A'));
  const file = cases.find(file => file.id === 'mission-log');
  assert.equal(recordInfo(file.chapters.at(-1)).label, 'Epilogue');
  assert.equal(recordInfo(cases.find(file => file.id === 'handler').chapters[0]).type, 'preview');
});
