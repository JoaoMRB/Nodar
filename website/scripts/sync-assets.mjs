// Copia para public/ o ícone que já existe no repositório, para o site usar sempre o mesmo que a app.
// Corre sozinho antes de `npm start` e `npm run build`.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(site, '../src/Nodar.App/Assets');
const pub = join(site, 'public');

rmSync(join(pub, 'screenshots'), { recursive: true, force: true }); // de versões anteriores do site
mkdirSync(join(pub, 'img'), { recursive: true });
for (const f of ['nodar-64.png', 'nodar-256.png']) cpSync(join(assets, f), join(pub, 'img', f));
cpSync(join(assets, 'nodar.ico'), join(pub, 'favicon.ico'));

console.log('assets: ícone copiado para public/');
