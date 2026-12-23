// Gera as imagens dos aparelhos que a app mostra, a partir dos modelos 3D do site.
// Uso: node tools/DeviceRenders/run.mjs   e abrir http://127.0.0.1:4310 num browser (a página faz tudo sozinha).
// Precisa das dependências do site (npm install em website/).
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const site = join(here, '../../website');
const out = join(here, '../../src/Nodar.App/Assets/Devices');
const esbuild = createRequire(join(site, 'package.json'))('esbuild');
const font = join(site, 'node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2');

mkdirSync(out, { recursive: true });
createServer(async (request, response) => {
  if (request.method === 'POST') {
    const name = request.url.slice(1);
    if (!/^[a-z0-9-]+\.webp$/.test(name)) return response.writeHead(400).end();
    const parts = [];
    for await (const part of request) parts.push(part);
    writeFileSync(join(out, name), Buffer.concat(parts));
    return response.end();
  }
  if (request.url === '/font.woff2') return response.end(readFileSync(font));
  if (request.url === '/render.js') {
    const { outputFiles } = await esbuild.build({
      entryPoints: [join(here, 'render.ts')],
      bundle: true,
      write: false,
      format: 'esm',
      nodePaths: [join(site, 'node_modules')],
    });
    return response.writeHead(200, { 'content-type': 'text/javascript' }).end(outputFiles[0].contents);
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><title>Aparelhos</title>
<style>@font-face{font-family:"Mona Sans Variable";src:url(/font.woff2);font-weight:200 900}
body{margin:0;background:linear-gradient(90deg,#08090a 50%,#d3d6d9 50%);color:#888;font:14px sans-serif}
main{display:grid;grid-template-columns:repeat(2,1fr)}section{display:flex;flex-wrap:wrap}canvas{width:110px}</style>
<p id="state">a desenhar…</p><main><section id="dark"></section><section id="light"></section></main>
<script type="module" src="/render.js"></script>`);
}).listen(4310, '127.0.0.1', () => console.log('abre http://127.0.0.1:4310'));
