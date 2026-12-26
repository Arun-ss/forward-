import { buildSync } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
const js = buildSync({ entryPoints: ['src/app.ts'], bundle: true, minify: true, write: false }).outputFiles[0].text;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', readFileSync('src/index.html', 'utf8').replace('<!--JS-->', () => `<script>${js}</script>`));
cpSync('public', 'dist', { recursive: true });
