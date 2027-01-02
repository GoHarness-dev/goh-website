import { z } from 'zod';

// data/ui.json is a copy of docs/ui.json in GoHarness, which is generated from
// the terminal UI's code. The site takes its colors and references from it.
const named = z.object({ name: z.string().min(1), text: z.string().min(1) });
const group = z.object({ name: z.string().min(1), commands: z.array(named).min(1) });
const color = z.string().regex(/^(#[0-9a-f]{6})?$/);
const theme = z.object({
  name: z.string(), background: color, panel: color, foreground: color, muted: color,
  accent: color, warn: color, good: color, bad: color,
});
const uiSchema = z.object({
  schema: z.literal(1),
  stages: z.array(group.extend({ text: z.string().min(1) })).min(1),
  while_running: z.array(named).min(1),
  rail: z.array(named).min(1),
  typing: z.array(named).min(1),
  access: z.array(named).min(1),
  themes: z.array(theme).refine((all) => ['dark', 'light'].every((name) =>
    all.some((item) => item.name === name && Object.values(item).every(Boolean))), 'dark and light need every color'),
  cli: z.array(group).min(1),
});
export type UI = z.infer<typeof uiSchema>;
export const readUI = (input: unknown) => uiSchema.parse(input);

export function themeCss(ui: UI): string {
  const [light, dark] = ['light', 'dark'].map((name) => ui.themes.find((item) => item.name === name)!);
  const names = {
    paper: 'background', wash: 'panel', ink: 'foreground', muted: 'muted',
    accent: 'accent', passed: 'good', refused: 'warn', failed: 'bad',
  } as const;
  const lines = Object.entries(names).map(([token, key]) => `  --${token}: light-dark(${light[key]}, ${dark[key]});`);
  return `:root {\n${lines.join('\n')}\n}\n`;
}
