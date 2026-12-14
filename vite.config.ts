import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const APPROVALS = resolve(__dirname, 'src/data/approvals.json');

/**
 * The review page saves decisions into src/data/approvals.json through the
 * dev server, so the game (and the next build) uses what was approved.
 */
function approvals(): Plugin {
  return {
    name: 'pelagora-approvals',
    configureServer(server) {
      server.middlewares.use('/__approvals', (req, res) => {
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            try {
              const data = JSON.parse(body);
              const clean = { buildings: data.buildings ?? {}, icons: data.icons ?? {} };
              writeFileSync(APPROVALS, JSON.stringify(clean, null, 2) + '\n');
              res.end('ok');
            } catch {
              res.statusCode = 400;
              res.end('bad json');
            }
          });
          return;
        }
        res.setHeader('content-type', 'application/json');
        res.end(readFileSync(APPROVALS, 'utf8'));
      });
    },
    // Saving a decision should not reload the review page.
    handleHotUpdate({ file }) {
      if (file === APPROVALS) return [];
    },
  };
}

// Three pages: the game, the building gallery and the review page.
export default defineConfig({
  // Relative base: the build works from any folder (GitHub Pages /repo/, Vercel root).
  base: './',
  plugins: [approvals()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        gallery: resolve(__dirname, 'gallery.html'),
        review: resolve(__dirname, 'review.html'),
      },
    },
  },
});
