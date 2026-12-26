'use strict';

// #84: the ownership guard behind plugin.api.update(), run against the shared
// contract fixture so it covers the same shapes ItsWiz writes.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const HoldCoursePlugin = require('./_bootstrap.js');
const { guardExternalUpdate, EXTERNAL_API_VERSION } = HoldCoursePlugin;

const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'contract-data.json'), 'utf8'));
const fresh = () => structuredClone(FIXTURE);
const lec = (d) => d.semesters[0].classes[0].lectures[0];
const asg = (d, id) => d.semesters[0].classes[0].lectures[0].assignments.find(a => a.id === id);
const always = () => true;

test('sync-owned fields and new objects pass untouched', () => {
  const before = fresh();
  const after = fresh();
  lec(after).title = 'Ny titel';
  lec(after).description = 'Ny beskrivelse';
  lec(after).vswDescription = 'Ny beskrivelse';
  asg(after, 'asg-read-1').dueDate = '2026-09-08';
  lec(after).assignments.push({ id: 'new-1', title: 'Ny', status: 'not-started', vswKey: 'k' });
  const expected = structuredClone(after);
  assert.deepEqual(guardExternalUpdate(before, after, always), []);
  assert.deepEqual(after, expected);
});

test('status pill, grade, notes and class contact fields are restored', () => {
  const before = fresh();
  asg(before, 'asg-read-1').status = 'in-progress';
  asg(before, 'asg-read-1').grade = '12';
  const after = structuredClone(before);
  asg(after, 'asg-read-1').status = 'done';
  asg(after, 'asg-read-1').grade = '';
  lec(after).notes = 'overskrevet';
  after.semesters[0].classes[0].professorEmail = 'x@via.dk';
  const restored = guardExternalUpdate(before, after, always);
  assert.equal(restored.length, 4);
  assert.deepEqual(after, before);
});

test('not-started -> done is the one status move allowed, and never back', () => {
  const before = fresh();
  const after = fresh();
  asg(after, 'asg-prep-1').status = 'done';
  assert.deepEqual(guardExternalUpdate(before, after, always), []);

  const back = structuredClone(after);
  asg(back, 'asg-prep-1').status = 'not-started';
  guardExternalUpdate(after, back, always);
  assert.equal(asg(back, 'asg-prep-1').status, 'done');
});

test('a linked note the user picked stays; an empty one may be filled', () => {
  const before = fresh();
  const after = fresh();
  asg(after, 'asg-read-1').linkedNote = 'andet.md';
  after.semesters[0].classes[0].assignments[0].linkedNote = 'fyldt.md';
  guardExternalUpdate(before, after, always);
  assert.equal(asg(after, 'asg-read-1').linkedNote, asg(before, 'asg-read-1').linkedNote);
  assert.equal(after.semesters[0].classes[0].assignments[0].linkedNote, 'fyldt.md');
});

test('removal: stamped or dead-link objects may go, the user\'s own may not', () => {
  const before = fresh();
  const stamped = fresh();
  lec(stamped).assignments = lec(stamped).assignments.filter(a => a.id !== 'asg-read-1');
  assert.doesNotThrow(() => guardExternalUpdate(before, stamped, always));

  const own = fresh();
  own.semesters[0].classes[0].assignments = [];
  assert.throws(() => guardExternalUpdate(before, own, always), /Studieopgave/);

  const withDead = fresh();
  withDead.semesters[0].classes[0].assignments[0].linkedNote = 'væk.md';
  const pruned = structuredClone(withDead);
  pruned.semesters[0].classes[0].assignments = [];
  assert.doesNotThrow(() => guardExternalUpdate(withDead, pruned, p => p !== 'væk.md'));
});

test('a lecture moved to another class keeps its identity and fields', () => {
  const before = fresh();
  const after = fresh();
  const moved = after.semesters[0].classes[0].lectures.shift();
  after.semesters[0].classes.push({ id: 'cls-2', lectures: [moved], assignments: [] });
  assert.deepEqual(guardExternalUpdate(before, after, always), []);
});

const stub = () => {
  const plugin = new HoldCoursePlugin();
  Object.assign(plugin, {
    app: { vault: { adapter: { exists: async () => true } } },
    data: fresh(), saves: 0, repaints: 0, blocked: false, _saving: 0, _reloading: false,
    _reloadBlocked() { return this.blocked; },
    _normalizeData() {}, applyEinkClass() {}, applyUiScale() {},
    refreshMainView() { this.repaints++; },
    async save() { this.saves++; },
  });
  return plugin;
};
globalThis.window = { setTimeout };

test('api.update(): one save, repaint, restore report, sync-only', async () => {
  const plugin = stub();
  asg(plugin.data, 'asg-read-1').status = 'in-progress';

  const { result, restored } = await plugin._externalUpdate((d) => {
    lec(d).title = 'Opdateret';
    asg(d, 'asg-read-1').status = 'not-started';
    return 'ok';
  });
  assert.equal(result, 'ok');
  assert.equal(plugin.saves, 1);
  assert.equal(plugin.repaints, 1);
  assert.equal(lec(plugin.data).title, 'Opdateret');
  assert.equal(asg(plugin.data, 'asg-read-1').status, 'in-progress');
  assert.equal(restored.length, 1);

  await plugin._externalUpdate(() => {});
  assert.equal(plugin.saves, 1, 'no save when nothing changed');

  await assert.rejects(plugin._externalUpdate(async () => {}), /synchronous/);

  const edited = await plugin._externalUpdate((d) => { asg(d, 'asg-read-1').grade = '10'; }, { userEdits: true });
  assert.deepEqual(edited.restored, []);
  assert.equal(asg(plugin.data, 'asg-read-1').grade, '10', 'userEdits skips the guard');
  assert.equal(EXTERNAL_API_VERSION, 1);
});

test('api.update() waits while a dialog is open, also one opened during the link lookup', async () => {
  const plugin = stub();
  let lookups = 0, ran = 0;
  plugin.app.vault.adapter.exists = async () => {
    if (lookups++ === 0) {
      plugin.blocked = true;
      setTimeout(() => { asg(plugin.data, 'asg-read-1').grade = '7'; plugin.blocked = false; }, 50);
    }
    return true;
  };
  await plugin._externalUpdate((d) => { ran++; lec(d).title = 'Opdateret'; });
  assert.equal(ran, 1);
  assert.equal(asg(plugin.data, 'asg-read-1').grade, '7', "the user's edit survives");
  assert.equal(lec(plugin.data).title, 'Opdateret');
});

test('guardExternalUpdate leaves top-level data.groups alone (#117)', () => {
  const before = fresh();
  before.groups = [{ id: 'grp-1', name: 'Study group', classId: before.semesters[0].classes[0].id, meetings: [{ id: 'm-1', date: '2026-09-01' }] }];
  const after = structuredClone(before);
  after.groups[0].name = 'Renamed';
  after.groups[0].meetings[0].date = '2026-09-02';
  after.groups.push({ id: 'grp-2', name: 'New' });
  const restored = guardExternalUpdate(before, after, always);
  assert.deepEqual(after.groups, before.groups, 'a writer may not touch groups at all');
  assert.ok(restored.length >= 1);

  const gone = structuredClone(before);
  gone.groups = [];
  guardExternalUpdate(before, gone, always);
  assert.deepEqual(gone.groups, before.groups, 'removing a group is undone');
});
