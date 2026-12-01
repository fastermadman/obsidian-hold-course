'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calLegendFilterPasses, isWeekendDate } = require('./_bootstrap.js');

const CLS_A = { id: 'a' };
const CLS_B = { id: 'b' };

function lecture(cls)               { return { kind: 'lecture', cls }; }
function assignment(cls, type)      { return { kind: 'assignment', cls, assignment: { type } }; }
function exam(cls)                  { return { kind: 'exam', cls }; }

test('class toggle gates every kind from that class', () => {
  const classesOn  = { a: true, b: false };
  const typesOn    = { Reading: true, Exam: true };

  assert.equal(calLegendFilterPasses(lecture(CLS_A), classesOn, typesOn), true);
  assert.equal(calLegendFilterPasses(lecture(CLS_B), classesOn, typesOn), false);
  assert.equal(calLegendFilterPasses(assignment(CLS_B, 'Reading'), classesOn, typesOn), false);
  assert.equal(calLegendFilterPasses(exam(CLS_B), classesOn, typesOn), false);
});

test('assignment items also need their type toggled on', () => {
  const classesOn = { a: true };
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Reading'), classesOn, { Reading: true }), true);
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Reading'), classesOn, { Reading: false }), false);
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Writing'), classesOn, { Reading: true }), false);
});

test('exam items are gated by the "Exam" type toggle, not a kind toggle', () => {
  const classesOn = { a: true };
  assert.equal(calLegendFilterPasses(exam(CLS_A), classesOn, { Exam: true }), true);
  assert.equal(calLegendFilterPasses(exam(CLS_A), classesOn, { Exam: false }), false);
});

test('lecture items only need the class check — no type gate applies', () => {
  const classesOn = { a: true };
  assert.equal(calLegendFilterPasses(lecture(CLS_A), classesOn, {}), true);
});

test('isWeekendDate: Saturday/Sunday true, weekdays false', () => {
  assert.equal(isWeekendDate(new Date('2026-09-05T12:00:00')), true);  // Saturday
  assert.equal(isWeekendDate(new Date('2026-09-06T12:00:00')), true);  // Sunday
  assert.equal(isWeekendDate(new Date('2026-09-07T12:00:00')), false); // Monday
});

// #68 — the legend only has dots for CAL_LEGEND_TYPES, so a type outside that
// list has no toggle that could ever reveal it. External data is the source:
// in-app creation always defaults to 'Other'.
test('a type with no legend dot folds into the "Other" toggle', () => {
  const classesOn = { a: true };
  const allOn  = { Reading: true,  Writing: true,  Discussion: true,  Project: true,  Exam: true,  Preparation: true,  Other: true  };
  const allOff = { Reading: false, Writing: false, Discussion: false, Project: false, Exam: false, Preparation: false, Other: false };

  // 'Quiz' has a style and an icon (ASSIGNMENT_TYPE_STYLE/ICON) but no legend dot.
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Quiz'), classesOn, allOn), true);
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Quiz'), classesOn, allOff), false);

  // A missing type — what sync_hold_course.py can write — behaves the same.
  assert.equal(calLegendFilterPasses(assignment(CLS_A, undefined), classesOn, allOn), true);
  assert.equal(calLegendFilterPasses(assignment(CLS_A, undefined), classesOn, allOff), false);

  // Folding into Other means the Other dot alone governs it.
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Quiz'), classesOn, { ...allOn, Other: false }), false);
});

// #117 / #109 option A — Groups' meeting items. `cls` is the linked class or null.
function meeting(group, cls)        { return { kind: 'meeting', title: group.name, group, meeting: {}, cls: cls || null }; }
const GROUP = { id: 'g1' };

test('a meeting passes while every class is on, linked or not', () => {
  const classesOn = { a: true, b: true };
  assert.equal(calLegendFilterPasses(meeting(GROUP, null), classesOn, {}, { g1: true }), true);
  assert.equal(calLegendFilterPasses(meeting(GROUP, CLS_A), classesOn, {}, { g1: true }), true);
});

test('a meeting is gated by its own group toggle', () => {
  assert.equal(calLegendFilterPasses(meeting(GROUP, CLS_A), { a: true }, {}, { g1: false }), false);
});

test('with a class toggled off, a meeting shows only if linked to a class still on', () => {
  const oneOff = { a: true, b: false };
  assert.equal(calLegendFilterPasses(meeting(GROUP, null), oneOff, {}, { g1: true }), false);
  assert.equal(calLegendFilterPasses(meeting(GROUP, CLS_B), oneOff, {}, { g1: true }), false);
  assert.equal(calLegendFilterPasses(meeting(GROUP, CLS_A), oneOff, {}, { g1: true }), true);
});

test('a type outside the legend (a custom type) folds into Other, and Exam keeps its own toggle', () => {
  const classesOn = { a: true };
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Seminar'), classesOn, { Other: true }), true);
  assert.equal(calLegendFilterPasses(assignment(CLS_A, 'Seminar'), classesOn, { Other: false }), false);
});
