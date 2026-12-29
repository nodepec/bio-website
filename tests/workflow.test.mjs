import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import config from '../playwright.config.mjs';

const workflow = readFileSync(new URL('../.github/workflows/test.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const jobs = Object.fromEntries(workflow.slice(workflow.indexOf('\njobs:\n') + 7).split(/^(?=  \w+:$)/m).map(text => [/^  (\w+):/.exec(text)?.[1], text]).filter(([name]) => name));

test('the check that guards main waits for every other job, and passes only when all of them do', () => {
  const others = Object.keys(jobs).filter(name => name !== 'test');
  assert.ok(others.length > 0);
  assert.match(jobs.test, /^    if: always\(\)$/m, 'a skipped check counts as passed');
  assert.deepEqual(/^    needs: \[([^\]]+)\]$/m.exec(jobs.test)[1].split(', '), others);
  for (const name of others) {
    assert.ok(jobs.test.includes(`${name.toUpperCase()}: \${{ needs.${name}.result }}`), name);
    assert.ok(jobs.test.includes(`test "$${name.toUpperCase()}" = success`), name);
  }
});

test('every browser of the configuration is opened on some machine, once', () => {
  assert.deepEqual([...jobs.browsers.matchAll(/--project=(\w+)/g)].map(match => match[1]).sort(), config.projects.map(({ name }) => name).sort());
});

test('actions are pinned to commits', () => {
  for (const [, reference] of workflow.matchAll(/uses: \S+@(\S+)/g)) assert.match(reference, /^[\da-f]{40}$/);
});
