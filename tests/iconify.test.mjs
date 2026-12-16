import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankCandidates, checkSvg, slug } from '../skills/architecture-diagrams/scripts/lib/iconify.mjs';

const cols = {
  logos: { name: 'SVG Logos', license: { spdx: 'CC0-1.0' } },
  mdi: { name: 'MDI', license: { spdx: 'Apache-2.0' } },
  nc: { name: 'Non-commercial', license: { spdx: 'CC-BY-NC-4.0' } },
  gpl: { name: 'GPL set', license: { spdx: 'GPL-3.0' } },
};

test('ranking prefers exact brand marks and drops non-permissive licences', () => {
  const r = rankCandidates(['mdi:slack', 'nc:slack', 'gpl:slack', 'logos:slack', 'logos:slack-icon', 'mdi:slack-outline'], cols, 'slack');
  assert.equal(r[0].id, 'logos:slack-icon');
  assert.ok(!r.some((c) => c.prefix === 'nc' || c.prefix === 'gpl'));
  assert.ok(r.findIndex((c) => c.id === 'mdi:slack') < r.findIndex((c) => c.id === 'mdi:slack-outline'));
});

test('unknown licence is refused', () => {
  assert.equal(rankCandidates(['x:slack'], {}, 'slack').length, 0);
});

test('checkSvg refuses active content and normalises size', () => {
  assert.throws(() => checkSvg('<svg><script>alert(1)</script></svg>'));
  assert.throws(() => checkSvg('<svg><rect onload="x()"/></svg>'));
  assert.throws(() => checkSvg('<html></html>'));
  const ok = checkSvg('<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24"><path d="M0 0"/></svg>');
  assert.match(ok, /width="64" height="64"/);
});

test('slug', () => assert.equal(slug('Satellite Dish!'), 'satellite-dish'));
