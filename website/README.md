# Site do Nodar

Site de apresentação do Nodar, com uma **demo interativa** da app que corre no browser. Dá para ver como funciona antes de instalar.

Feito em **Angular 22** (componentes standalone, signals, zoneless) e SCSS. Os aparelhos em 3D usam **three.js**, carregado só depois do texto. A letra é a Mona Sans, servida pelo próprio site. Gera um site estático.

## Correr

```bash
cd website
npm install
npm start          # http://localhost:4200
npm run build      # dist/nodar-site/browser
```

`npm start` e `npm run build` correm primeiro [`scripts/sync-assets.mjs`](scripts/sync-assets.mjs). O script copia para `public/` o ícone da app (`src/Nodar.App/Assets`), por isso o site e a app usam sempre o mesmo. As cópias não vão para o git.

## Estrutura

```
src/
├── styles.scss              # Cores, letra e peças comuns
├── app/
│   ├── app.ts               # A página
│   ├── art/                 # O metal líquido e os aparelhos em 3D (ver abaixo)
│   ├── i18n/                # pt.ts, en.ts (mesmas chaves, verificado pelo TypeScript) e o serviço de idioma
│   ├── shared/              # Logótipo e ligações
│   ├── demo/                # A demo: a janela da app com a rede fictícia do modo demonstração
│   └── sections/            # Uma por cada parte da página
```

Em `art/`:

- `models.ts` tem os modelos dos aparelhos, feitos em código.
- `stage.ts` é a rede vista de cima, com o router a emitir ondas. `portrait.ts` desenha um aparelho sozinho (`<canvas appPortrait="nas">`).
- `field.ts` é o metal líquido do fim da página e `figure.ts` a impressão digital de cada aparelho.

A cor só aparece nos aparelhos que ainda não conheces. O resto é prateado, preto e branco. As animações param fora do ecrã e respeitam a opção do sistema para reduzir movimento.

## Demo

A demo usa a mesma rede fictícia de `Nodar.exe --demo` ([DemoData.cs](../src/Nodar.App/Services/DemoData.cs)). Os dispositivos, IPs e MACs são inventados. Os CVEs mostrados são reais para as versões dos serviços (NVD e CISA KEV). Nada é analisado de verdade e nada sai do browser.

## Publicar

O workflow [`.github/workflows/website.yml`](../.github/workflows/website.yml) publica o site no GitHub Pages sempre que há alterações em `website/`, no ícone da app. Só é preciso ativar uma vez: **Settings → Pages → Source: GitHub Actions**.
