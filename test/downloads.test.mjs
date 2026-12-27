import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalize, platforms } from '../downloads/manifest.mjs';

const ids = ['costdoc', 'tickets', 'receipt', 'auditdesk', 'hirelens'];
const file = { filename: 'test.zip', url: 'https://example.org/test.zip', sha256: 'ab'.repeat(32) };
const artifact = { ...file, platform: 'windows-x64', size_mb: 21 };
const release = { product_id: 'costdoc', version: '1.2.3', status: 'available', artifacts: [artifact] };

test('published manifest has known products, valid statuses and complete downloads', () => {
  const rows = JSON.parse(readFileSync(new URL('../downloads/releases.json', import.meta.url)));
  const keys = rows.map(row => row.product_id ?? row.product);
  assert.ok(keys.length && keys.every(id => ids.includes(id)));
  assert.equal(new Set(keys).size, keys.length);
  const products = normalize(rows);
  assert.deepEqual(products.map(p => p.id), ids);
  for (const row of rows) {
    const id = row.product_id ?? row.product;
    const product = products.find(p => p.id === id);
    if (row.product_id) {
      assert.ok(row.name && row.tagline && ['available', 'coming_soon'].includes(row.status));
      assert.ok(Array.isArray(row.artifacts));
      if (row.changelog_url) assert.ok(product.changelog);
    }
    if (row.status === 'coming_soon') {
      assert.deepEqual(row.artifacts, []);
    } else {
      assert.ok(product.artifacts.length);
      assert.equal(product.artifacts.length, (row.artifacts ?? row.downloads).length);
      assert.equal(new Set(product.artifacts.map(a => a.platform)).size, product.artifacts.length);
    }
  }
});

test('native records keep dates and only offer published platforms', () => {
  const [item] = normalize([{ ...release, release_date: '2026-12-01' }]);
  assert.equal(item.date, '2026-12-01');
  assert.deepEqual(item.artifacts, [artifact]);
  for (const patch of [{status: 'coming_soon'}, {version: null}, {status: 'unknown'}]) {
    assert.deepEqual(normalize([{...release, ...patch}])[0].artifacts, []);
  }
});

test('MonoMatrix output can replace the manifest, including partial releases', () => {
  const downloads = ['macos-arm64', 'macos-x86_64', 'windows-x64'].map(target =>
    ({...file, target, size: 22020096}));
  const rows = normalize([{product: 'tickets', version: 'v2.0.0', downloads}]);
  assert.deepEqual(rows[0].artifacts, []);
  assert.deepEqual(rows[1].artifacts.map(a => a.platform), platforms);
  assert.equal(rows[1].artifacts[1].size_mb, 21);
});

test('invalid packages never become download links', () => {
  for (const patch of [{url: 'javascript:alert(1)'}, {url: '//example.org/'}, {url: ''},
    {sha256: '123'}, {platform: 'linux'}, {size_mb: 0}, {filename: ''}]) {
    const [item] = normalize([{...release, artifacts: [{...artifact, ...patch}]}]);
    assert.deepEqual(item.artifacts, []);
  }
  assert.throws(() => normalize({}), TypeError);
});
