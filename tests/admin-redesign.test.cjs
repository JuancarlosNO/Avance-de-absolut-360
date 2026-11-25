const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'admin.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'admin-redesign.css'), 'utf8');

test('loads the redesign after existing admin styles without replacing application markup', () => {
  const oldStyles = html.indexOf('site-wide-polish.css');
  const newStyles = html.indexOf('admin-redesign.css');
  assert.ok(oldStyles >= 0 && newStyles > oldStyles);
  assert.match(html, /id="section-dashboard"/);
  assert.match(html, /id="section-products"/);
  assert.match(html, /id="section-orders"/);
  assert.match(html, /id="section-quotes"/);
});

test('redesign covers navigation, work surfaces, tables, and responsive layouts', () => {
  for (const selector of ['.admin-sidebar', '.admin-topbar', '.admin-section', '.admin-table', '.modal-overlay']) {
    assert.ok(css.includes(selector), `missing style coverage for ${selector}`);
  }
  assert.match(css, /@media\s*\(max-width:\s*960px\)/);
  assert.match(css, /@media\s*\(max-width:\s*640px\)/);
  assert.match(css, /prefers-reduced-motion/);
});

function getTokens(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const block = css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`));
  assert.ok(block, `missing token block ${selector}`);
  return Object.fromEntries([...block[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2]]));
}

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255).map(value =>
    value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4
  );
  return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + .05) / (dark + .05);
}

test('light and dark palettes keep content and sidebar text at WCAG AA contrast', () => {
  for (const selector of ['.admin-body', '.admin-body.dark-mode']) {
    const t = getTokens(selector);
    for (const [foreground, background] of [
      ['--admin-text', '--admin-surface'],
      ['--admin-muted', '--admin-surface'],
      ['--admin-text', '--admin-bg'],
      ['--admin-sidebar-text', '--admin-sidebar-bg'],
      ['--admin-sidebar-muted', '--admin-sidebar-bg']
    ]) {
      assert.ok(t[foreground] && t[background], `${selector} needs ${foreground} and ${background}`);
      assert.ok(contrast(t[foreground], t[background]) >= 4.5,
        `${selector}: ${foreground}/${background} contrast is below 4.5:1`);
    }
  }
});
