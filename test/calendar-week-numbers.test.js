// Run: node test/calendar-week-numbers.test.js
// Pulls getISOWeekNumber out of main.js.
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../main.js', 'utf8');
const a = src.indexOf('function getISOWeekNumber(');
const week = new Function(`${src.slice(a, src.indexOf('const MONTH_GRID_DAYS', a))}; return getISOWeekNumber;`)();

assert.strictEqual(week('2026-01-01'), 1);
assert.strictEqual(week('2026-12-28'), 53); // 2026 has 53 weeks
assert.strictEqual(week('2027-01-03'), 53); // still 2026's last week
assert.strictEqual(week('2027-01-04'), 1);
assert.strictEqual(week('2024-12-30'), 1);  // belongs to 2025
assert.strictEqual(week('2026-03-30'), 14); // just after a DST change
console.log('ok');
