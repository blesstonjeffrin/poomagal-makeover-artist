import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {createApiApp} from './server/app';

const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD =
  process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

async function startServer() {
  const app = createApiApp();

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `VILVAH BRIDAL JEWELLERY server listening at http://localhost:${PORT}/ (${
        IS_PROD ? 'production' : 'development'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start VILVAH server:', err);
  process.exit(1);
});
