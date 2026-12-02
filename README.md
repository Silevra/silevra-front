# Silevra Serviços — Frontend

Interface web do Silevra Serviços. A API fica no [silevra-back](https://github.com/Silevra/silevra-back).

## Desenvolvimento local

Use Node.js 24 e npm. Inicie a API conforme o README do backend e execute os comandos nesta pasta.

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

## Produção

Em produção, sirva `dist` com o `Caddyfile` incluído ou configure o servidor estático para encaminhar `/api` à API e entregar `index.html` nas rotas do React. No Caddy, defina `SILEVRA_WEB_ORIGIN` com o domínio público e `SILEVRA_API_TARGET` com o endereço interno da API quando diferente de `127.0.0.1:3001`. Execute `caddy run --config Caddyfile` a partir desta pasta.

## Testes de navegador

Inicie o backend local com os dados de demonstração usando npm run seed no backend. Se você alterou DEMO_PASSWORD, exporte o mesmo valor no terminal do Playwright. Depois execute:

```powershell
npx playwright install chromium
npm run test:e2e
```

O Playwright inicia o Vite. Para testar um frontend que já esteja rodando, defina `SILEVRA_BASE_URL` com a origem correspondente.
