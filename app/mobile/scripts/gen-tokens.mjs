// Sinh src/theme/tokens.generated.ts từ ../../ds/tokens.json (nguồn sự thật của design system).
// Chạy: node scripts/gen-tokens.mjs  — không sửa tay file sinh ra.
import { readFileSync, writeFileSync } from 'node:fs';
const T = JSON.parse(readFileSync(new URL('../../../ds/tokens.json', import.meta.url), 'utf8'));
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const px = (v) => Number(String(v).replace('px', ''));
const resolve = (v, which, all) => {
  if (typeof v === 'string' && v.startsWith('{')) {
    const ref = all.find((t) => t.name === v.slice(1, -1));
    return resolve(ref.value, which, all);
  }
  return typeof v === 'string' ? v : v[which];
};
const colors = { light: {}, dark: {} };
for (const t of T.color.tokens)
  for (const k of ['light', 'dark']) colors[k][camel(t.name)] = resolve(t.value, k, T.color.tokens);
const spacing = Object.fromEntries(T.spacing.tokens.map((t) => [camel(t.name.replace('space-', 's')), px(t.value)]));
const radius = Object.fromEntries(T.radius.tokens.map((t) => [camel(t.name.replace('radius-', '')), px(t.value)]));
const type = Object.fromEntries(
  T.type.groups.flatMap((g) => g.styles).map((s) => [camel(s.name), {
    fontSize: px(s.fontSize), lineHeight: px(s.lineHeight), fontWeight: String(s.fontWeight),
    ...(s.letterSpacing ? { letterSpacing: Number(s.letterSpacing.replace('em', '')) * px(s.fontSize) } : {}),
  }]),
);
const out = `/* Sinh tự động từ ds/tokens.json bởi scripts/gen-tokens.mjs — không sửa tay. */\n` +
  `export const colors = ${JSON.stringify(colors, null, 2)} as const;\n` +
  `export const spacing = ${JSON.stringify(spacing, null, 2)} as const;\n` +
  `export const radius = ${JSON.stringify(radius, null, 2)} as const;\n` +
  `export const typeScale = ${JSON.stringify(type, null, 2)} as const;\n`;
writeFileSync(new URL('../src/theme/tokens.generated.ts', import.meta.url), out);
console.log('ok', Object.keys(colors.light).length, 'colors');
