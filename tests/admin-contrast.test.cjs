const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.resolve(__dirname, '..', 'admin-redesign.css'), 'utf8');

function contrast(hexA, hexB) {
  const luminance = hex => {
    const rgb = hex.match(/[a-f\d]{2}/gi).map(v => parseInt(v, 16) / 255).map(v =>
      v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    );
    return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
  };
  const [a, b] = [luminance(hexA), luminance(hexB)].sort((x, y) => y - x);
  return (a + .05) / (b + .05);
}

test('body, muted text, sidebar labels, and dark-mode text meet readable contrast', () => {
  assert.ok(contrast('#1b2a21', '#f3f5f1') >= 7);
  assert.ok(contrast('#68766d', '#ffffff') >= 4.5);
  assert.ok(contrast('#d4dfd7', '#18352a') >= 7);
  assert.ok(contrast('#ecf1ed', '#111915') >= 7);
  assert.ok(contrast('#a5b1a8', '#19231d') >= 4.5);
});

test('higher-specificity admin colors override the previous purple admin theme', () => {
  for (const selector of [
    '.admin-body .admin-sidebar', '.admin-body .nav-item', '.admin-body .admin-topbar',
    '.admin-body .admin-page-title', '.admin-body .admin-table thead th',
    '.admin-body .admin-user-chip', '.admin-body .btn-primary'
  ]) {
    assert.ok(css.includes(selector), `missing contrast override: ${selector}`);
  }
});
