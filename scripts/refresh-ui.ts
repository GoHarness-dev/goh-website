// Brings the terminal UI's description, and links to its guide, to the release
// recorded in data/engine.json. Run it after refresh:engine.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { engineRepository, readEngineCatalog } from '../src/lib/engine.ts';
import { readUI } from '../src/lib/ui.ts';
import { updateCatalog } from './github-release.ts';

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const { release } = readEngineCatalog(JSON.parse(await readFile(local('../data/engine.json'), 'utf8')));
if (!release) throw new Error('data/engine.json has no release');

const response = await fetch(`https://raw.githubusercontent.com/${engineRepository}/${release.tag}/docs/ui.json`, { signal: AbortSignal.timeout(15_000) });
if (response.status === 404) {
  console.log(`${release.tag} has no docs/ui.json; data/ui.json is kept`); // v1.3.1 and older
} else {
  if (!response.ok) throw new Error(`Reading docs/ui.json at ${release.tag} failed (HTTP ${response.status})`);
  const ui = await response.json();
  readUI(ui);
  await updateCatalog(local('../data/ui.json'), ui);
  console.log(`data/ui.json follows ${release.tag}`);
}

const page = local('../src/content/verification.md');
const text = await readFile(page, 'utf8');
await writeFile(page, text.replaceAll(/(GoHarness-dev\/goh\/blob\/)v[^/]+\//g, `$1${release.tag}/`));
