'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

global.document = { body: { classList: { contains: (c) => c === 'hc-eink' } } };

const { COLOR_PALETTE, accentText } = require('./_bootstrap.js');

function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
function lum(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
const contrast = (a, b) => { const [hi, lo] = lum(a) > lum(b) ? [a, b] : [b, a]; return (lum(hi) + 0.05) / (lum(lo) + 0.05); };

// #9: grayscale mode paints classes in neutral grays (R=G=B).
test('every class accent has a neutral gray in grayscale mode', () => {
  for (const c of COLOR_PALETTE) {
    const [r, g, b] = [1, 3, 5].map(i => c.accentEink.slice(i, i + 2));
    assert.equal(r, g, `${c.name} is not neutral`);
    assert.equal(g, b, `${c.name} is not neutral`);
    assert.ok(c.fillEink.startsWith('color-mix('), `${c.name} has a fill`);
  }
});

test('accentText returns the neutral gray in grayscale mode', () => {
  for (const c of COLOR_PALETTE) assert.equal(accentText(c), c.accentEink);
});

// The reason for the neutral palette: upstream's same-hue shades collapse to
// near-identical gray. The six neutral steps must stay clearly apart and still
// read as text on their own badge background.
test('the six grays are distinct and clear 4.5:1 on their own bg', () => {
  const lums = COLOR_PALETTE.map(c => lum(c.accentEink));
  const sorted = [...lums].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i] - sorted[i - 1] >= 0.02, 'steps at least 0.02 apart');
  for (const c of COLOR_PALETTE) assert.ok(contrast(c.accentEink, c.bg) >= 4.5, `${c.name} contrast`);
});

test('adjacent class slots are not neighbours on the gray ladder', () => {
  const lums = COLOR_PALETTE.map(c => lum(c.accentEink));
  for (let i = 1; i < lums.length; i++) assert.ok(Math.abs(lums[i] - lums[i - 1]) >= 0.04, `slot ${i - 1} vs ${i}`);
});
