import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { engine } from './engine.mjs';
import { readSave, restoreBackup, withSaveLock, writeSave } from './save-store.mjs';

const dir = mkdtempSync(join(tmpdir(), 'dmgpt-save-'));
const path = join(dir, 'campaign.json');
const e = engine(() => 0.5);
const validate = s => e.validate(s);
const cli = (...args) => spawnSync(process.execPath, [new URL('./cli.mjs', import.meta.url).pathname, ...args], { encoding: 'utf8' });
try {
  let r = cli('new', path);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readSave(path, validate).revision, 0);
  assert.equal(cli('new', path).status, 1);
  const command = JSON.stringify({ id: 'save-test-1', expectedRevision: 0, type: 'journal', summary: 'Save test', present: [] });
  r = cli('apply', path, command);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readSave(path, validate).revision, 1);
  assert.equal(readSave(path + '.bak', validate).revision, 0);
  assert.equal(cli('apply', path, command).status, 1);
  assert.equal(readSave(path, validate).revision, 1);
  assert.throws(() => withSaveLock(path, () => withSaveLock(path, () => {})), /EEXIST/);
  assert.equal(existsSync(path + '.lock'), false);
  writeFileSync(path, '{corrupted');
  assert.equal(cli('validate', path).status, 1);
  r = cli('restore', path);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readSave(path, validate).revision, 0);
  assert.equal(readFileSync(path + '.pre-restore', 'utf8'), '{corrupted');
  assert.throws(() => writeSave(path, e.demo(), { create: true }), /save exists/);
  assert.equal(existsSync(path + '.lock'), false);
  console.log('save-store: 13 assertions passed');
} finally { rmSync(dir, { recursive: true, force: true }); }
