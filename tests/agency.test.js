import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { roster } from '../scripts/agents.js';
import { prepareRGB } from '../scripts/urfd-input.js';

test('each project role is local, minimal and linked in both routing guides', async () => {
  const roles = await roster();
  const names = roles.map((role) => role.name);
  assert.equal(names.length, new Set(names).size);
  assert.ok(roles.length > 0);
  for (const role of roles) {
    assert.deepEqual(Object.keys(role).sort(), ['description', 'developer_instructions', 'name']);
  }
  for (const file of ['AGENTS.md', 'docs/agency/README.md']) {
    const text = await readFile(file, 'utf8');
    const registered = Array.from(
      text.matchAll(/\.codex\/agents\/(sv_[a-z_]+)\.toml/g),
      (match) => match[1],
    );
    assert.deepEqual(registered.sort(), names);
    for (const [, name] of text.matchAll(/\b(sv_[a-z]+)\b/g)) {
      assert.ok(names.includes(name), 'Unknown role in ' + file + ': ' + name);
    }
  }
});

test('agent preview uses only the requested instructions and the literal task', async () => {
  const roles = await roster();
  const task = 'Đối chiếu báo nhầm với mẫu tổng hợp';
  const preview = spawnSync(process.execPath, ['scripts/agents.js', 'sv_cv', task], {
    encoding: 'utf8',
  });
  assert.equal(preview.status, 0, preview.stderr);
  assert.ok(preview.stdout.includes(task));
  for (const role of roles) {
    assert.equal(
      preview.stdout.includes(role.developer_instructions.trim()),
      role.name === 'sv_cv',
    );
  }
});

test('unknown role is rejected instead of loading an arbitrary path', () => {
  const out = spawnSync(process.execPath, ['scripts/agents.js', '../README.md'], {
    encoding: 'utf8',
  });
  assert.equal(out.status, 1);
  assert.equal(out.stdout, '');
});

test('URFD inspection accepts only documented clip identifiers', () => {
  for (const bad of [
    '../other',
    'fall-00',
    'fall-99',
    'fall-31',
    'adl-41',
    'adl-1',
    'fall-13.mp4',
  ]) {
    assert.throws(() => prepareRGB('data/urfd', 'runs', bad), /mã clip URFD/);
  }
});
