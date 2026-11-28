// Monta a landing em dist/: copia src/ e troca as marcas %...% (versão e endereços).
// Sem dependências: é só uma página estática.
import { cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const here = new URL('.', import.meta.url).pathname;
const src = join(here, 'src');
const dist = join(here, 'dist');
const { version } = JSON.parse(readFileSync(join(here, '../../package.json'), 'utf8'));

// Endereços dos dois sites. Dá pra trocar no build (ex.: quando tiver domínio próprio).
const APP_URL = (process.env.APP_URL ?? 'https://simplecall.antonioinaciodev.workers.dev').replace(/\/$/, '');
const SITE_URL = (process.env.SITE_URL ?? 'https://simplecall-site.antonioinaciodev.workers.dev').replace(/\/$/, '');
const marks = { '%VERSION%': version, '%APP_URL%': APP_URL, '%APP_HOST%': new URL(APP_URL).host, '%SITE_URL%': SITE_URL };

rmSync(dist, { recursive: true, force: true });
cpSync(src, dist, { recursive: true });

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

for (const file of walk(dist).filter((f) => /\.(html|css|js|txt)$/.test(f))) {
  let text = readFileSync(file, 'utf8');
  for (const [mark, value] of Object.entries(marks)) text = text.replaceAll(mark, value);
  writeFileSync(file, text);
}

console.log(`landing v${version} → dist/ (app em ${APP_URL})`);
