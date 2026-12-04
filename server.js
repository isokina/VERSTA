import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.DEFAULT_APP_PORT) || 3000;
const distDir = path.join(__dirname, 'dist');
const serveDir = fs.existsSync(path.join(distDir, 'index.html')) ? distDir : __dirname;

const BLOCKED_PATHS = new Set([
  '/server.js',
  '/vite.config.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
]);

app.use((req, res, next) => {
  if (BLOCKED_PATHS.has(req.path)) {
    return res.status(404).end();
  }
  next();
});

app.use(express.static(serveDir, { index: 'index.html' }));

app.get('/', (_req, res) => {
  res.sendFile(path.join(serveDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`VERSTA server listening on http://0.0.0.0:${PORT} (dir: ${serveDir})`);
});
