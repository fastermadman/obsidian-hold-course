// Run: node test/calendar-weekends.test.js
// Pulls calendarColumns out of main.js.
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../main.js', 'utf8');
const a = src.indexOf('function calendarColumns(');
const cols = new Function(`${src.slice(a, src.indexOf('const MONTH_GRID_DAYS', a))}; return calendarColumns;`)();
const busy = (...days) => [0, 1, 2, 3, 4, 5, 6].map(i => days.includes(i));

assert.deepStrictEqual(cols(busy(), false), [0, 1, 2, 3, 4, 5, 6]);
assert.deepStrictEqual(cols(busy(), true), [0, 1, 2, 3, 4]); // empty weekdays stay
assert.deepStrictEqual(cols(busy(5), true), [0, 1, 2, 3, 4, 5]);
assert.deepStrictEqual(cols(busy(6), true), [0, 1, 2, 3, 4, 6]);
console.log('ok');
