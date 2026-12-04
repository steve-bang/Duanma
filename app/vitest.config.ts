import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: {
    alias: {
      '@pfm/config': r('./config/src/index.ts'),
      '@pfm/domain': r('./domain/src/index.ts'),
      '@pfm/data': r('./data/src/index.ts'),
      '@pfm/i18n': r('./i18n/src/index.ts'),
    },
  },
  test: { include: ['*/test/**/*.test.ts'] },
});
