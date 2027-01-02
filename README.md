# ZZLink

Gerador de links para o WhatsApp. Digite um número de telefone e obtenha um link `wa.me` pronto para copiar, compartilhar ou abrir diretamente no WhatsApp.

**[→ Abrir o ZZLink](https://zapzaplink.pages.dev)**

## Funcionalidades

- Link gerado ao clicar em "Gerar link" ou pressionar Enter, com mensagem opcional
- Código do país selecionado aplicado automaticamente, inclusive ao colar números com `+55`
- Cursor já no campo do telefone ao abrir no computador
- Botão para colar o número com um toque
- Copiar link para o clipboard
- Abrir diretamente no WhatsApp
- Compartilhar via Web Share API (mobile)
- QR Code do link gerado, com download em PNG
- Histórico dos últimos 20 links, salvo só no navegador
- Layout responsivo, a partir de 320px
- Uso completo por teclado e suporte a leitor de tela

## Stack

| Camada | Tecnologia |
|---|---|
| Build | [Vite](https://vitejs.dev/) |
| Linguagem | TypeScript (strict) |
| Reatividade | [Alpine.js](https://alpinejs.dev/), na versão para [CSP](https://alpinejs.dev/advanced/csp) |
| QR Code | [qrcode](https://github.com/soldair/node-qrcode) |
| Testes | [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/) e [axe](https://github.com/dequelabs/axe-core) |
| Linting | ESLint + typescript-eslint + unicorn |
| Formatação | Prettier |
| Git hooks | Husky + lint-staged |

Alpine.js, `qrcode` e as fontes vêm do npm e entram no build: o site não carrega nada de outros domínios, exceto o script de medição que o Cloudflare insere ao publicar. O `qrcode` é baixado só quando o modal de QR Code abre.

## Desenvolvimento

```bash
npm install
npm run dev        # http://localhost:5173
```

### Scripts disponíveis

```bash
npm run build          # Verifica tipos (tsc) e gera dist/
npm run preview        # Serve o build de produção localmente

npm run lint           # ESLint em todo o projeto
npm run lint:fix       # ESLint com auto-fix
npm run format         # Prettier em .ts, .css e páginas HTML
npm run format:check   # Verifica formatação sem alterar arquivos

npm test               # Vitest (execução única)
npm run test:watch     # Vitest em modo watch
npm run test:coverage  # Vitest com cobertura V8; falha abaixo de 75% das linhas
npm run test:e2e       # Playwright contra dist/ (rode o build antes)

npm run verify         # Tudo: lint, formatação, testes com cobertura, build e testes de navegador
```

Antes do primeiro `test:e2e` ou `verify`, instale o navegador dos testes:

```bash
npx playwright install chromium
```

Para rodar um único arquivo de testes:

```bash
npx vitest run src/phone.test.ts
```

### Pré-requisitos

- Node.js 22.13+ ou 24+
- npm ≥ 9

## Estrutura

```
zzlink_web/
├── src/
│   ├── main.ts        # Entrada: registra o componente e inicia o Alpine.js
│   ├── zzlink.ts      # Componente: estado e ações da página
│   ├── countries.ts   # Países e o que muda com cada um
│   ├── history.ts     # Histórico no localStorage
│   ├── phone.ts       # Leitura do número, código do país e URL (pura, sem DOM)
│   ├── qr.ts          # Desenho do QR Code, com o qrcode carregado sob demanda
│   ├── toast.ts       # Controlador de notificações (puro, sem DOM)
│   └── style.css      # Estilos, processados pelo Vite
├── e2e/               # Testes de navegador (Playwright)
├── docs/              # Handoff de design, origem das imagens, planos e designs
├── public/            # Ícones, imagem de compartilhamento, manifest, _headers e robots.txt
├── index.html         # Markup Alpine.js com x-data="zzlink()"
├── 404.html           # Página para endereços inexistentes
├── vite.config.ts
├── playwright.config.ts
├── tsconfig.app.json  # TypeScript para src/ (noEmit)
└── tsconfig.node.json # TypeScript para arquivos de config
```

## Como funciona

O componente `zzlink` fica em `src/zzlink.ts`, é registrado em `src/main.ts` com `Alpine.data` e é referenciado pelo `index.html` via `x-data="zzlink()"`. O Alpine.js torna o objeto retornado reativo — sem build step de framework, sem virtual DOM.

A leitura dos números fica em `phone.ts` (funções puras, com testes unitários). O `zzlink.ts` liga essas funções ao estado da página. Os testes unitários verificam o componente sem navegador, e os testes em `e2e/` verificam a página inteira no navegador.

## Deploy

O site é hospedado no [Cloudflare Pages](https://developers.cloudflare.com/pages/), no projeto `zapzaplink`, com deploy automático via GitHub:

- **Produção:** todo push na `main` publica em https://zapzaplink.pages.dev
- **Desenvolvimento:** todo push na `dev` publica em https://dev.zapzaplink.pages.dev, para conferir antes de ir para produção
- **Preview:** cada um desses deploys também tem uma URL única, `https://<hash>.zapzaplink.pages.dev`

O Cloudflare publica a `main` sem esperar o CI. Por isso, a `main` só muda por um Pull Request vindo de `dev`, aberto quando for hora de publicar, e o merge só deve ser feito com o CI verde. O trabalho do dia a dia é integrado em `dev`, sem Pull Request.

Antes de subir, verifique localmente:

```bash
npm run verify     # as mesmas verificações do CI
npm run preview    # serve dist/ em http://localhost:4173
```

Depois de publicar mudanças em cabeçalhos ou endereços, confira no site:

- um endereço inexistente responde 404;
- a página inicial traz o cabeçalho `Content-Security-Policy`;
- a prévia aparece ao compartilhar o endereço no WhatsApp.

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

### Segurança

O mesmo `public/_headers` traz a Content-Security-Policy, que só aceita arquivos do próprio site e a medição do Cloudflare. O `npm run preview` e os testes de navegador usam a mesma política.

### Medição de visitas

O **Web Analytics** do Cloudflare mostra visitas, origem, páginas, países, navegadores e desempenho. Ele não registra query strings nem ações como copiar um link, e o endereço da página nunca contém o telefone ou a mensagem.

O script não está no repositório: o Cloudflare o insere ao publicar. Para ligar:

1. No dashboard, abra [**Workers & Pages**](https://dash.cloudflare.com/?to=/:account/workers-and-pages) e selecione o projeto `zapzaplink`.
2. Na aba **Metrics**, em **Web Analytics**, clique em **Enable**.
3. Publique de novo: o script só entra na publicação seguinte.

Os dados aparecem em [**Web Analytics**](https://dash.cloudflare.com/?to=/:account/web-analytics), no dashboard. Só a produção é medida: em `dev` o script também é inserido, mas o Cloudflare recusa o envio, e o console do navegador mostra um erro de CORS em `/cdn-cgi/rum`. Isso é esperado.

A política de segurança já libera `https://static.cloudflareinsights.com` (script) e `https://cloudflareinsights.com` (envio).

### Referências

- [Deploy de projetos Vite no Cloudflare Pages](https://developers.cloudflare.com/pages/framework-guides/deploy-a-vite3-project/)
- [Domínios personalizados](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Arquivo `_headers`](https://developers.cloudflare.com/pages/configuration/headers/)
- [Web Analytics no Cloudflare Pages](https://developers.cloudflare.com/pages/how-to/web-analytics/)
- [Perguntas frequentes do Web Analytics](https://developers.cloudflare.com/web-analytics/faq/)

## Licença

MIT © [Tiago Lage Payne de Pádua](https://github.com/tiagolpadua)
