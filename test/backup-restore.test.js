'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const HoldCoursePlugin = require('./_bootstrap.js');
const { parseBackup, backupCounts, dataFromBackup, CURRENT_DATA_VERSION, BACKUP_FORMAT } = require('./_bootstrap.js');

const makeData = () => ({
  dataVersion: CURRENT_DATA_VERSION,
  currentSemesterId: 's1',
  semesters: [{
    id: 's1', name: 'Fall 2026', term: 'Fall', year: 2026,
    resources: [{ id: 'r1' }],
    classes: [{
      id: 'c1',
      assignments: [{ id: 'a1' }],
      exams: [{ id: 'e1' }],
      lectures: [{ id: 'l1', assignments: [{ id: 'a2' }] }],
    }],
  }],
});

// A plugin shell with just what backup/restore touch; no Obsidian needed.
function fakePlugin(data, failCreate) {
  const files = new Map();
  const p = Object.create(HoldCoursePlugin.prototype);
  p.data = data;
  p.settings = { einkMode: true, mobileScale: 1.3, timeFormat: '24h' };
  p.manifest = { version: '1.8.0-fm.2' };
  p.saved = 0;
  p.saveData = async () => { p.saved++; };
  p.refreshTodayView = () => {};
  p.refreshMainView = () => {};
  p.app = { vault: {
    getAbstractFileByPath: (path) => files.get(path) || null,
    create: async (path, text) => { if (failCreate) throw new Error('disk full'); files.set(path, text); },
  } };
  p.files = files;
  return p;
}

test('backup round-trips and device settings stay put', async () => {
  const p = fakePlugin(makeData());
  const text = p._backupText();
  p.data = { semesters: [] }; // data changed since the backup
  const res = parseBackup(text);
  assert.ok(res.backup);
  const snapshot = await p.restoreBackup(res.backup);
  assert.deepEqual(p.data, makeData());
  assert.deepEqual(p.settings, { einkMode: true, mobileScale: 1.3, timeFormat: '24h' });
  assert.ok(p.files.has(snapshot), 'snapshot of the pre-restore data was written');
  assert.equal(JSON.parse(p.files.get(snapshot)).data.semesters.length, 0);
  assert.equal(p.saved, 1);
});

test('counts include lecture and class assignments, exams, resources', () => {
  assert.deepEqual(backupCounts(makeData()), { semesters: 1, classes: 1, lectures: 1, assignments: 2, exams: 1, resources: 1 });
});

test('a legacy inline settings block in a backup is dropped', () => {
  const d = makeData(); d.settings = { einkMode: true };
  assert.equal('settings' in dataFromBackup({ data: d }), false);
});

test('refuses newer dataVersion and newer backup format', () => {
  const wrap = (o) => JSON.stringify({ holdCourseBackup: BACKUP_FORMAT, data: makeData(), ...o });
  const newerData = makeData(); newerData.dataVersion = CURRENT_DATA_VERSION + 1;
  assert.match(parseBackup(wrap({ data: newerData })).error, /newer/);
  assert.match(parseBackup(wrap({ holdCourseBackup: BACKUP_FORMAT + 1 })).error, /newer/);
});

test('rejects non-backups', () => {
  assert.ok(parseBackup('not json').error);
  assert.ok(parseBackup('{"semesters":[]}').error);
  assert.match(parseBackup(JSON.stringify({ holdCourseBackup: 1, data: {} })).error, /no Hold Course data/);
});

test('restore changes nothing when the snapshot cannot be written', async () => {
  const p = fakePlugin(makeData(), true);
  const before = JSON.stringify(p.data);
  const res = await p.restoreBackup({ data: { semesters: [] } });
  assert.equal(res, null);
  assert.equal(JSON.stringify(p.data), before);
  assert.equal(p.saved, 0);
});

test('snapshot name never overwrites an existing file', async () => {
  const p = fakePlugin(makeData());
  const a = await p._writeNewExport('x.json', '1');
  const b = await p._writeNewExport('x.json', '2');
  assert.notEqual(a, b);
});
