# ZZLink

Gerador de links para o WhatsApp. Digite um número de telefone brasileiro e obtenha um link `wa.me` pronto para copiar, compartilhar ou abrir diretamente no WhatsApp.

**[→ Abrir o ZZLink](https://zapzaplink.pages.dev)**

## Funcionalidades

- Geração automática do link ao digitar (mínimo 10 dígitos)
- Código do país selecionado aplicado automaticamente, inclusive ao colar números com `+55`
- Copiar link para o clipboard
- Abrir diretamente no WhatsApp
- Compartilhar via Web Share API (mobile)
- QR Code do link gerado
- Layout responsivo mobile-first

## Stack

| Camada | Tecnologia |
|---|---|
| Build | [Vite](https://vitejs.dev/) |
| Linguagem | TypeScript (strict) |
| Reatividade | [Alpine.js](https://alpinejs.dev/) via CDN |
| QR Code | [QRCode.js](https://davidshimjs.github.io/qrcodejs/) via CDN |
| Testes | [Vitest](https://vitest.dev/) |
| Linting | ESLint + typescript-eslint + unicorn |
| Formatação | Prettier |
| Git hooks | Husky + lint-staged |

Zero dependências de runtime no npm — Alpine.js e QRCode.js são carregados via CDN.

## Desenvolvimento

```bash
npm install
npm run dev        # http://localhost:5173
```

### Scripts disponíveis

```bash
npm run build          # Verifica tipos (tsc) e gera dist/
npm run preview        # Serve o build de produção localmente

npm run lint           # ESLint em src/
npm run lint:fix       # ESLint com auto-fix
npm run format         # Prettier em src/ e index.html
npm run format:check   # Verifica formatação sem alterar arquivos

npm test               # Vitest (execução única)
npm run test:watch     # Vitest em modo watch
npm run test:coverage  # Vitest com relatório de cobertura V8
npm run test:e2e       # Playwright contra dist/ (rode o build antes)

npm run verify         # Tudo: lint, formatação, testes, build e testes de navegador
```

Para rodar um único arquivo de testes:

```bash
npx vitest run src/phone.test.ts
```

### Pré-requisitos

- Node.js ≥ 22
- npm ≥ 9

## Estrutura

```
zzlink_web/
├── src/
│   ├── main.ts        # Componente Alpine.js — wiring de estado e ações
│   ├── phone.ts       # Lógica de validação e geração de URL (pura, sem DOM)
│   ├── qr.ts          # Wrapper do QRCode.js (CDN global)
│   ├── toast.ts       # Controlador de notificações (puro, sem DOM)
│   └── style.css      # Tema WhatsApp verde, processado pelo Vite
├── index.html         # Markup Alpine.js com x-data="zzlink()"
├── vite.config.ts
├── tsconfig.app.json  # TypeScript para src/ (noEmit)
└── tsconfig.node.json # TypeScript para arquivos de config
```

## Como funciona

`window.zzlink` é registrado em `src/main.ts` e referenciado pelo `index.html` via `x-data="zzlink()"`. O Alpine.js (CDN) torna o objeto retornado reativo — sem build step de framework, sem virtual DOM.

A lógica de negócio fica exclusivamente em `phone.ts` (funções puras, totalmente testadas). O `main.ts` faz apenas o wiring entre essas funções e o estado reativo do Alpine.

## Deploy

O site é hospedado no [Cloudflare Pages](https://developers.cloudflare.com/pages/), no projeto `zapzaplink`, com deploy automático via GitHub:

- **Produção:** todo push na `main` publica em https://zapzaplink.pages.dev
- **Preview:** cada Pull Request gera uma URL única, `https://<hash>.zapzaplink.pages.dev`

Antes de subir, verifique o build localmente:

```bash
npm run build      # deve gerar dist/ sem erros
npm run preview    # serve dist/ em http://localhost:4173
```

### Configurar o projeto do zero

Necessário apenas para recriar o projeto ou publicar um fork. Requer uma conta gratuita no [Cloudflare](https://dash.cloudflare.com/) e o repositório no GitHub.

1. No [dashboard](https://dash.cloudflare.com/), acesse **Workers & Pages** → **Create** → aba **Pages** → **Connect to Git**.
2. Autorize o acesso ao GitHub, selecione o repositório **zzlink_web** e clique em **Begin setup**.
3. Preencha a configuração de build:

   | Campo | Valor |
   |---|---|
   | **Project name** | `zapzaplink` |
   | **Production branch** | `main` |
   | **Build command** | `npm run build` |
   | **Deploy command** | `npx wrangler pages deploy dist` |
   | **Builds for non-production branches** | ✅ marcado (preview URLs para PRs) |

4. Clique em **Save and Deploy**. O primeiro deploy leva cerca de 1-2 minutos.

Observações:

- O `npm install` é executado automaticamente antes do build.
- O nome do projeto é lido do `wrangler.toml`, então não é necessário passar `--project-name`. Ele também define o subdomínio `pages.dev`; se já estiver em uso, o Cloudflare sugere uma alternativa.
- Se aparecer **Build output directory** em vez de **Deploy command** (interface antiga), preencha apenas `dist` e deixe o deploy command em branco.
- Não há variáveis de ambiente obrigatórias: a versão é lida do `package.json` em tempo de build. Para adicionar alguma, use **Environment variables (advanced)** e defina o escopo (**Production**, **Preview** ou ambos).

### Domínio personalizado (opcional)

1. No dashboard do projeto, vá em **Custom domains** → **Set up a custom domain**.
2. Digite o domínio (ex.: `zzlink.com.br`) e clique em **Continue**.
3. Se o domínio já estiver no Cloudflare, o registro DNS é criado automaticamente. Se estiver em outro registrador, adicione um CNAME no painel dele:

   ```
   Tipo:  CNAME
   Nome:  @ (ou subdomínio, ex.: www)
   Valor: zapzaplink.pages.dev
   ```

4. Aguarde a propagação do DNS (até 24h, mas costuma levar minutos no Cloudflare).

O certificado TLS/SSL é emitido e renovado automaticamente.

### Cache

O Vite gera nomes de arquivo com hash, o que permite cache agressivo. Os headers ficam em [`public/_headers`](public/_headers), que o Vite copia para `dist/` e o Cloudflare Pages lê automaticamente: cache de 1 ano para `/assets/*` e nenhum cache para o `index.html`.

### Referências

- [Deploy de projetos Vite no Cloudflare Pages](https://developers.cloudflare.com/pages/framework-guides/deploy-a-vite3-project/)
- [Domínios personalizados](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Arquivo `_headers`](https://developers.cloudflare.com/pages/configuration/headers/)

## Licença

MIT © [Tiago Lage Payne de Pádua](https://github.com/tiagolpadua)
