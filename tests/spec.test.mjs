import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSpec } from '../skills/architecture-diagrams/scripts/lib/spec.mjs';
import { resolveKey, searchIcons } from '../skills/architecture-diagrams/scripts/lib/icons.mjs';

const ok = { nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'b' }] };

test('valid spec has no errors', () => {
  const r = validateSpec(ok);
  assert.deepEqual(r.errors, []);
  assert.equal(r.spec.direction, 'right');
  assert.equal(r.spec.theme, 'clean');
});

test('errors name the field and list valid options', () => {
  const r = validateSpec({ direction: 'sideways', nodes: [{ id: 'a', kind: 'queue' }], edges: [{ from: 'a', to: 'zz' }] });
  assert.ok(r.errors.some((e) => e.includes('direction') && e.includes('right, down')));
  assert.ok(r.errors.some((e) => e.includes('kind "queue"') && e.includes('messaging')));
  assert.ok(r.errors.some((e) => e.includes('"zz" does not exist')));
});

test('duplicate ids, bad groups and parent cycles are errors', () => {
  const r = validateSpec({
    groups: [{ id: 'g1', parent: 'g2' }, { id: 'g2', parent: 'g1' }],
    nodes: [{ id: 'g1' }, { id: 'n', group: 'nope' }],
  });
  assert.ok(r.errors.some((e) => e.includes('used twice')));
  assert.ok(r.errors.some((e) => e.includes('group "nope" does not exist')));
  assert.ok(r.errors.some((e) => e.includes('cycle')));
});

test('unknown icons warn with suggestions instead of failing', () => {
  const r = validateSpec({ nodes: [{ id: 'a', icon: 'postgress' }] });
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some((w) => w.includes('postgress') && w.includes('brands:postgresql')));
});

test('icon aliases resolve', () => {
  for (const [name, key] of [['postgres', 'brands:postgresql'], ['db', 'generic:database'], ['k8s', 'brands:kubernetes'], ['queue', 'generic:list-ordered'], ['brands:redis', 'brands:redis']]) {
    assert.equal(resolveKey(name), key, name);
  }
  assert.equal(searchIcons('kafka')[0].key, 'brands:apachekafka');
});
