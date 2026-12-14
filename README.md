# Silevra Serviços — Frontend

Interface web do Silevra Serviços. A API fica no [silevra-back](https://github.com/Silevra/silevra-back).

## Desenvolvimento local

Você precisa de acesso aos dois repositórios privados no GitHub, Node.js 24 e npm. Inicie a API conforme o README do backend. Depois, em outro terminal, execute os comandos na raiz do frontend.

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

`npm run start:dev` também inicia o servidor de desenvolvimento. Abra `http://localhost:5173`. O Vite encaminha `/api` para `http://127.0.0.1:3001`. Execute a API em outro terminal e ajuste `SILEVRA_DEV_API_URL` no arquivo .env se ela estiver em outro endereço. Mantenha credenciais no backend. Configure `APP_URL` no backend com a origem pela qual você abre o frontend.

```powershell
npm run lint
npm run typecheck
npm run build
```

## Piloto no Render

O [frontend de homologação](https://silevra-front.onrender.com) roda como Static Site no Render. Use a branch `main`, Node.js 24, o build `npm ci --include=dev && npm run build` e o diretório de publicação `dist`.

Consulte [`/version.json`](https://silevra-front.onrender.com/version.json) para conferir o commit servido pelo Render. O mesmo arquivo é gerado no Vercel com o commit do build.

Configure as regras como **Rewrite**, nesta ordem:

| Origem | Destino |
| --- | --- |
| `/api/*` | `https://silevra-back.onrender.com/api/*` |
| `/*` | `/index.html` |

A variável `APP_URL` é configurada no backend com o domínio público do frontend. As credenciais ficam no backend. Para desenvolver localmente, cada colaborador pode criar seu próprio `.env` a partir do modelo versionado.

## Hospedagem com Caddy

Em produção, sirva `dist` com o `Caddyfile` incluído ou configure o servidor estático para encaminhar `/api` à API e entregar `index.html` nas rotas do React. No Caddy, defina `SILEVRA_WEB_ORIGIN` com o domínio público e `SILEVRA_API_TARGET` com o endereço interno da API quando diferente de `127.0.0.1:3001`. Execute `caddy run --config Caddyfile` a partir desta pasta.

## Testes de navegador

Inicie o backend local com os dados de demonstração usando npm run seed no backend. Se você alterou DEMO_PASSWORD, exporte o mesmo valor no terminal do Playwright. Depois execute:

```powershell
npx playwright install chromium
npm run test:e2e
```

O Playwright inicia o Vite. Para testar um frontend que já esteja rodando, defina `SILEVRA_BASE_URL` com a origem correspondente.
