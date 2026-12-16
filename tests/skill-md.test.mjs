// Checks SKILL.md against the Agent Skills spec (agentskills.io/specification) and authoring best practices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = path.join(root, 'skills', 'architecture-diagrams');
const text = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
const fm = text.match(/^---\n([\s\S]*?)\n---\n/);

test('has YAML frontmatter', () => assert.ok(fm, 'frontmatter block missing'));

test('name follows the spec and matches the folder', () => {
  const name = fm[1].match(/^name:\s*(.+)$/m)[1].trim();
  assert.match(name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(name.length <= 64);
  assert.ok(!/anthropic|claude/.test(name), 'reserved word in name');
  assert.equal(name, path.basename(skillDir));
});

test('description is present, third person, <= 1024 chars', () => {
  const d = fm[1].match(/^description:\s*(.+)$/m)[1].trim();
  assert.ok(d.length > 50 && d.length <= 1024, `length ${d.length}`);
  assert.ok(!/^(I |You )/.test(d), 'description must be third person');
  assert.match(d, /Use when/);
});

test('body is under 500 lines', () => assert.ok(text.split('\n').length < 500));

test('linked references exist and are one level deep', () => {
  const links = [...text.matchAll(/\]\((references\/[^)#]+)/g)].map((m) => m[1]);
  assert.ok(links.length >= 4);
  for (const l of links) {
    assert.ok(fs.existsSync(path.join(skillDir, l)), l + ' missing');
    const ref = fs.readFileSync(path.join(skillDir, l), 'utf8');
    assert.ok(!/\]\(references\//.test(ref), l + ' links further into references/');
    if (ref.split('\n').length > 100) assert.match(ref, /Contents:/, l + ' is long and needs a table of contents');
  }
});

test('plugin and marketplace manifests agree', () => {
  const plugin = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8'));
  const market = JSON.parse(fs.readFileSync(path.join(root, '.claude-plugin', 'marketplace.json'), 'utf8'));
  assert.equal(market.plugins[0].name, plugin.name);
  assert.ok(market.name && market.owner?.name);
});
