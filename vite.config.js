import { defineConfig } from 'vite';
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from './api/dev-server.mjs';

try {
  process.loadEnvFile();
} catch {
  // no .env file — fine
}

function copyPhotographs() {
  return {
    name: 'copy-photographs',
    closeBundle() {
      const srcDir = resolve('Photographs');
      const outDir = resolve('dist/Photographs');
      if (!existsSync(srcDir)) return;
      mkdirSync(outDir, { recursive: true });
      for (const file of readdirSync(srcDir)) {
        if (file.endsWith('.webp')) {
          cpSync(resolve(srcDir, file), resolve(outDir, file));
        }
      }
    },
  };
}

export default defineConfig({
  base: '/',
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          gsap: ['gsap'],
        },
      },
    },
  },
  plugins: [
    copyPhotographs(),
    {
      name: 'api-server',
      configureServer(server) {
        const handler = createServer();
        server.middlewares.use('/api', (req, res, next) => {
          handler(req, res, next);
        });
      },
    },
  ],
});
