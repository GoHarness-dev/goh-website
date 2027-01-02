import type { APIRoute } from 'astro';
import data from '../../data/ui.json';
import { readUI, themeCss } from '../lib/ui';

export const GET: APIRoute = () =>
  new Response(themeCss(readUI(data)), { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
