import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localDashboard } from './scripts/local-dashboard.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  plugins: [react(), localDashboard(resolve(root, 'data/dashboard.json'))],
  server: { watch: { ignored: ['**/data/**', '**/secrets/**'] }, fs: { allow: [root], deny: ['.env', '.env.*', '**/.dev.vars*', '**/secrets/**', '**/data/**', '**/.git/**', '**/*.{crt,pem,key}'] } },
});
