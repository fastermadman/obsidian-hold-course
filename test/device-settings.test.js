'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeDeviceSettings, migrateDeviceSettings, timeFormatFor, uiScaleFor } = require('./_bootstrap.js');

// #114 / #108: only einkMode is device-local. Everything else, upstream's
// course settings included, stays in the synced data.settings.

// A realistic upstream 1.15.0 data.settings block.
function upstreamSettings() {
  return {
    einkMode: true,
    uiScale: 110,
    uiScaleMobile: 120,
    notesFolder: 'Notes',
    meetingNotesFolder: 'Meetings',
    lectureTemplate: 'Templates/Lecture',
    assignmentTemplate: 'Templates/Assignment',
    meetingTemplate: 'Templates/Meeting',
    exportFolder: 'Export',
    syllabusFolder: 'Syllabi',
    customTypes: ['Lab report'],
    customExamTypes: ['Oral'],
    gradeScale: [{ letter: '12', min: 90 }],
    wordsPerMinute: 200,
    calendarSkip: ['exam'],
  };
}

test('normalizeDeviceSettings: garbage → defaults, einkMode coerced to boolean', () => {
  assert.deepEqual(normalizeDeviceSettings(null), { einkMode: false });
  assert.deepEqual(normalizeDeviceSettings('nonsense'), { einkMode: false });
  assert.deepEqual(normalizeDeviceSettings({ einkMode: 1 }), { einkMode: false });
  assert.deepEqual(normalizeDeviceSettings({ einkMode: true, mobileScale: 1.3 }), { einkMode: true });
});

test('migration lifts only einkMode; every upstream course setting survives a save/load round trip', () => {
  const settings = upstreamSettings();
  const expected = upstreamSettings();
  delete expected.einkMode;

  const res = migrateDeviceSettings(settings, null, false);
  assert.deepEqual(res.device, { einkMode: true });
  assert.equal(res.deviceDirty, true); // no device file yet → create it
  assert.equal(res.settingsDirty, true);
  assert.deepEqual(settings, expected);

  // Simulate data.json being saved and loaded again, then migrated a second time.
  const reloaded = JSON.parse(JSON.stringify(settings));
  const again = migrateDeviceSettings(reloaded, { einkMode: true }, false);
  assert.deepEqual(reloaded, expected);
  assert.equal(again.settingsDirty, false);
  assert.equal(again.deviceDirty, false);
  assert.deepEqual(again.device, { einkMode: true });
});

test('an existing device file wins over a stale einkMode synced into data.settings', () => {
  const settings = { einkMode: true, uiScale: 100 };
  const res = migrateDeviceSettings(settings, { einkMode: false }, false);
  assert.deepEqual(res.device, { einkMode: false });
  assert.equal('einkMode' in settings, false);
  assert.equal(res.settingsDirty, true);
});

test('no device file and no einkMode: nothing to write', () => {
  const res = migrateDeviceSettings({ uiScale: 100 }, null, false);
  assert.deepEqual(res.device, { einkMode: false });
  assert.equal(res.deviceDirty, false);
  assert.equal(res.settingsDirty, false);
});

test('old fork device file: mobileScale becomes uiScaleMobile on mobile only', () => {
  const mobile = { uiScale: 100 };
  const m = migrateDeviceSettings(mobile, { einkMode: true, mobileScale: 1.3, timeFormat: 'auto' }, true);
  assert.equal(mobile.uiScaleMobile, 130);
  assert.equal(uiScaleFor(mobile, true), 130);
  assert.equal(m.deviceDirty, true); // old keys must be dropped from the file

  const desktop = { uiScale: 100 };
  migrateDeviceSettings(desktop, { einkMode: false, mobileScale: 1.0 }, false);
  assert.equal(desktop.uiScaleMobile, undefined);
});

test('an uiScaleMobile already in data.settings is not overwritten by the old mobileScale', () => {
  const settings = { uiScaleMobile: 120 };
  migrateDeviceSettings(settings, { mobileScale: 1.5 }, true);
  assert.equal(settings.uiScaleMobile, 120);
});

test('old fork device file: timeFormat moves into data.settings, first device wins', () => {
  const settings = {};
  const res = migrateDeviceSettings(settings, { einkMode: false, timeFormat: '24h' }, false);
  assert.equal(settings.timeFormat, '24h');
  assert.equal(res.deviceDirty, true);

  const other = { timeFormat: '12h' };
  migrateDeviceSettings(other, { timeFormat: '24h' }, false);
  assert.equal(other.timeFormat, '12h');
});

test('timeFormatFor only accepts auto/12h/24h, otherwise auto', () => {
  assert.equal(timeFormatFor({ timeFormat: '24h' }), '24h');
  assert.equal(timeFormatFor({ timeFormat: '12h' }), '12h');
  assert.equal(timeFormatFor({ timeFormat: 'nonsense' }), 'auto');
  assert.equal(timeFormatFor({}), 'auto');
  assert.equal(timeFormatFor(undefined), 'auto');
});
