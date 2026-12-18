import { closeSync, copyFileSync, existsSync, openSync, readFileSync, renameSync, rmSync, writeFileSync, constants } from 'node:fs';
import { dirname, basename, join } from 'node:path';

export function withSaveLock(path, action) {
  const lock = path + '.lock';
  const fd = openSync(lock, 'wx', 0o600);
  try { return action(); }
  finally { closeSync(fd); rmSync(lock); }
}

export function readSave(path, validate) {
  return validate(JSON.parse(readFileSync(path, 'utf8')));
}

// The caller holds the lock. Preserve the previous save before replacing it.
export function writeSave(path, state, { create = false } = {}) {
  if (create && existsSync(path)) throw Error('save exists');
  const tmp = join(dirname(path), `.${basename(path)}.${process.pid}.tmp`);
  const fd = openSync(tmp, 'wx', 0o600);
  try {
    writeFileSync(fd, JSON.stringify(state, null, 2) + '\n');
    closeSync(fd);
    if (!create && existsSync(path)) copyFileSync(path, path + '.bak', constants.COPYFILE_FICLONE);
    renameSync(tmp, path);
  } catch (error) {
    try { closeSync(fd); } catch { /* already closed */ }
    rmSync(tmp, { force: true });
    throw error;
  }
}

export function restoreBackup(path, validate) {
  const backup = readSave(path + '.bak', validate);
  // Retain even a corrupt current save for inspection after recovery.
  if (existsSync(path)) {
    copyFileSync(path, path + '.pre-restore', constants.COPYFILE_FICLONE);
  }
  const tmp = join(dirname(path), `.${basename(path)}.${process.pid}.restore.tmp`);
  try {
    copyFileSync(path + '.bak', tmp, constants.COPYFILE_FICLONE);
    renameSync(tmp, path);
  } catch (error) { rmSync(tmp, { force: true }); throw error; }
  return backup;
}
