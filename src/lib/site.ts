import { engineGitHub, readEngineCatalog } from './engine.ts';
import engineData from '../../data/engine.json';

export const upstream = engineGitHub;
// The release the site describes; the release sync moves it.
export const engineTag = readEngineCatalog(engineData).release?.tag ?? 'main';
export const taggedSource = `${upstream}/blob/${engineTag}`;
export const userGuide = `${taggedSource}/docs/USER_GUIDE.md`;

export const siteRoutes = {
  home: '',
  start: 'get-started/',
  terminal: 'terminal/',
  downloads: 'downloads/',
  verification: 'verification/',
  benchmarks: 'benchmarks/',
} as const;
export type SitePage = keyof typeof siteRoutes | 'not-found';

export function path(route = ''): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${route}`;
}
