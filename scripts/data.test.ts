import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { readBenchmarkSets, readPaper } from '../src/lib/benchmarks.ts';
import { engineFromLatest } from '../src/lib/engine.ts';
import { readUI, themeCss } from '../src/lib/ui.ts';
import { catalogFromLatest, configSchema, packages, readCatalog } from '../src/lib/downloads.ts';

function json(path: string) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
}

const complete = json('./fixtures/complete-release.json');
const partial = json('./fixtures/partial-release.json');
const config = configSchema.parse({
  repository: 'fixture-owner/fixture-desktop',
  requiredVariants: ['macos-universal', 'ubuntu-amd64', 'windows-amd64'],
});

test('latest complete release exposes uploaded, nonempty, recognized assets only', () => {
  const catalog = catalogFromLatest(config, complete);
  assert.equal(catalog.status, 'complete');
  assert.deepEqual(readCatalog(catalog, config), catalog);
  if (catalog.status !== 'complete') return;
  assert.deepEqual(catalog.assets.map(({ variant }) => variant), packages.map(({ id }) => id));
  assert.equal(catalog.assets[0].digest, `sha256:${'ab'.repeat(32)}`);
  const unconfirmed = {
    ...complete,
    assets: complete.assets.map((asset: { name: string }) => asset.name === packages[4].name
      ? { ...asset, size: 0, state: 'open' }
      : asset),
  };
  const verifiedAssetsOnly = catalogFromLatest(config, unconfirmed);
  assert.ok(verifiedAssetsOnly.status === 'complete' && !verifiedAssetsOnly.assets.some(({ variant }) => variant === 'windows-arm64'));
  const allRequired = configSchema.parse({ ...config, requiredVariants: packages.map(({ id }) => id) });
  assert.equal(catalogFromLatest(allRequired, unconfirmed).status, 'partial');
});

test('latest partial release exposes no downloadable assets', () => {
  const catalog = catalogFromLatest(config, partial);
  assert.deepEqual(catalog, { schemaVersion: 1, repository: config.repository, status: 'partial', missing: config.requiredVariants });
});

test('absence, draft and prerelease metadata expose no downloadable assets', () => {
  for (const release of [null, { ...complete, draft: true }, { ...complete, prerelease: true }, { ...complete, published_at: null }]) {
    assert.deepEqual(catalogFromLatest(config, release), { schemaVersion: 1, repository: config.repository, status: 'absent' });
  }
  assert.equal(catalogFromLatest(config, { ...complete, tag_name: 'stable-2026-11' }).status, 'complete');
  assert.throws(() => catalogFromLatest(config, {}));
});

test('catalog validation rejects a wrong repository and an incomplete complete catalog', () => {
  const catalog = catalogFromLatest(config, complete);
  assert.throws(() => readCatalog({ ...catalog, repository: 'example/wrong' }, config));
  assert.throws(() => readCatalog({ ...catalog, assets: [] }, config));
});

test('benchmark files keep their order, match their name and chart numeric cells', () => {
  const file = '../data/benchmarks/harness-bench-rounds.json';
  const seed = json(file);
  const nextFile = '../data/benchmarks/next-report.json';
  const next = { ...json(file), id: 'next-report', published: '2027-01-04' };
  assert.deepEqual(readBenchmarkSets({ [file]: seed, [nextFile]: next }).map(({ id }) => id), ['next-report', seed.id]);
  assert.throws(() => readBenchmarkSets({ [nextFile]: seed }));
  next.sections[0].result.charts[0].columns = [1, 9];
  assert.throws(() => readBenchmarkSets({ [nextFile]: next }));
});

test('published scores have one value per agent, and ours matches the measured groups', () => {
  const paper = json('../data/harness-bench-paper.json');
  const { goharness } = readPaper(paper);
  const { sections } = json('../data/benchmarks/harness-bench-rounds.json');
  for (const [index, id, readTasks, scoredTasks] of [[0, 'qwen4-27b', 28, 28], [1, 'qwen38-27b', 28, 28], [2, 'full-run', 84, 81]] as const) {
    const [, read, scored] = sections.find((section: { id: string }) => section.id === id).result.rows[0];
    const { score, tasks } = goharness[index];
    assert.equal(tasks, readTasks + scoredTasks);
    assert.ok(Math.abs(score - (readTasks * read + scoredTasks * scored) / tasks) < 0.06);
  }
  paper.models[0].scores.pop();
  assert.throws(() => readPaper(paper));
});

test('engine catalog follows the stable tag and only exposes recognized uploaded assets', () => {
  const source = json('./fixtures/engine-release.json');
  const { release } = engineFromLatest(source);
  assert.equal(release?.tag, 'v9.2.3');
  assert.equal(Object.keys(release?.assets ?? {}).length, 7);
  assert.equal(release?.assets['goh-linux-amd64'], 15339680);
  assert.equal(engineFromLatest({ ...source, prerelease: true }).release, null);
  const partial = engineFromLatest({ ...source, assets: [
    { name: 'goh-linux-amd64', state: 'open', size: 600 },
    { name: 'goh-darwin-amd64', state: 'uploaded', size: 500 },
    { name: 'goh-windows-amd64.exe', state: 'uploaded', size: 250 },
    { name: 'goh-windows-amd64.exe', state: 'uploaded', size: 300 },
  ] });
  assert.deepEqual(partial.release?.assets, { 'goh-darwin-amd64': 500 });
});

test('the terminal UI description is complete and gives the site its colors', () => {
  const ui = json('../data/ui.json');
  assert.match(themeCss(readUI(ui)), /--accent: light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\);/);
  const unsafe = structuredClone(ui);
  unsafe.themes.find(({ name }: { name: string }) => name === 'dark').accent = 'red;}';
  assert.throws(() => readUI(unsafe));
  assert.throws(() => readUI({ ...ui, schema: 2 }));
});
