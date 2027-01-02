# Changelog

Todas as mudanças notáveis deste projeto são documentadas aqui.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/)
e o projeto adere ao [Versionamento Semântico](https://semver.org/lang/pt-BR/).

---

## [1.7.0] — 2027-01-01

### Adicionado

- Sitemap, indicado no `robots.txt`, para os buscadores encontrarem o site.

---

## [1.6.0] — 2027-01-01

### Adicionado

- Tag que comprova ao Google Search Console quem é o dono do site.

---

## [1.5.1] — 2027-01-01

### Corrigido

- Colar só o código do país, como "+55", avisa que não há número.
- Negar a permissão de colar não mostra erro quando o número já foi digitado.
- Leitores de tela anunciam o número colado.

---

## [1.5.0] — 2027-01-01

### Adicionado

- No computador, o cursor já começa no campo do telefone.
- Botão para colar o número, dentro do campo vazio.

### Corrigido

- O campo de telefone pede aos gerenciadores de senhas (LastPass, 1Password e Bitwarden) que não mostrem o ícone deles ali.

---

## [1.4.1] — 2027-01-01

### Alterado

- A descrição do site, mostrada em buscadores e redes sociais, diz que ele é instalável e não tem anúncios nem cookies de rastreio.

---

## [1.4.0] — 2027-01-01

### Adicionado

- Medição de visitas pelo Web Analytics do Cloudflare, sem enviar o telefone nem a mensagem.

---

## [1.3.0] — 2027-01-01

### Adicionado

- O site pode ser instalado como aplicativo pelo Chrome, no computador e no celular. Ainda precisa de internet para abrir.

---

## [1.2.0] — 2027-01-01

### Adicionado

- Clicar em um link recente o traz de volta ao card, com número e mensagem, pronto para abrir, compartilhar ou ver o QR Code.

### Removido

- Botão de copiar na lista de links recentes: a cópia é feita pelo card.

---

## [1.1.1] — 2027-01-01

### Alterado

- Instruções para agentes (`AGENTS.md`) atualizadas para o `agentic-workflow` 2.0.0, sem mudanças no site.

---

## [1.1.0] — 2027-01-01

### Adicionado

- Ícone do app no topo, na aba e na tela inicial do celular, e imagem ao compartilhar o endereço do site.
- Página própria para endereços inexistentes, que agora respondem 404.
- Lista de países com setas, Home, End, Enter, Espaço, Esc e Tab.
- Política de segurança (Content-Security-Policy) que só aceita arquivos do próprio site.

### Corrigido

- Textos e botões com contraste baixo, como "Abrir", "Gerar link" e o código do país na lista.
- Leitores de tela anunciam o erro junto do campo, o nome do campo de mensagem, o país escolhido, o número de cada item do histórico e quando o link fica pronto.
- A página e o QR Code cabem em telas de 320px, e o número digitado aparece inteiro.
- Escolher de novo o país atual não apaga mais o número digitado.
- Excluir um item do histórico mantém o foco do teclado por perto.
- O modal do QR Code pode ser rolado em telas baixas, como a do celular deitado.
- Animações desligadas para quem pede menos movimento no sistema.

- Links de outros países não recebem mais o prefixo `55` do Brasil.
- Números colados com o código do país (ex.: `+55 11 91234-5678`) não são mais truncados nem geram link para outro número.
- O país muda sozinho quando o número digitado ou colado começa com `+` ou `00`. Código de país fora da lista mostra um erro em vez de gerar um link errado.
- Dígitos a mais não são mais cortados em silêncio: o campo mantém o texto e mostra um erro. O mesmo vale para textos em que não dá para saber qual é o número.
- Editar o começo ou o meio de um número não troca mais o país cedo demais nem move o cursor para o fim.
- O zero antes do DDD (ex.: `011 91234-5678`) é descartado em vez de cortar o último dígito.
- Editar ou remover a mensagem descarta o link gerado antes.
- Esc não tira mais o foco do campo quando não há nada aberto.
- A lista de países fecha ao clicar em qualquer outro ponto da página.
- Modal, lista e avisos não piscam mais durante o carregamento.
- Copiar um link do histórico não marca mais o resultado como "Copiado!".
- O modal avisa quando não é possível gerar o QR Code.
- Um item estragado no histórico salvo é descartado sozinho, sem atrapalhar os demais.

### Alterado

- Fontes servidas pelo próprio site, sem chamadas ao Google.
- QR Code gerado com `qrcode` (npm), carregado só ao abrir o modal, no lugar do QRious (CDN).
- Testes de navegador com Playwright, executados também no CI.
- Novo `npm run verify`, que roda todas as verificações, usado também pelo CI.
- Testes unitários cobrem todo o código, com mínimo de 75% das linhas exigido pelo `npm run verify`.
- Lint e formatação cobrem todo o projeto, não só `src/`.
- Alpine.js 3.17 e Vitest 4.1.12, que corrige vulnerabilidades em dependências de desenvolvimento.
- Documentação atualizada e handoff de design movido para `docs/`.

---

## [1.0.7] — 2027-01-01

### Corrigido

- CI atualizado para Node 24: o lint falhava no Node 20, incompatível com `eslint-plugin-unicorn` 68.
- URLs do site na documentação, que agora apontam para `https://zapzaplink.pages.dev`.

### Alterado

- Guia de deploy integrado ao [README](README.md#deploy); `DEPLOY.md` removido.
- Pré-requisito de Node.js atualizado para ≥ 22.
- Bump de versão para `1.0.7` em `package.json` e `package-lock.json`.

---

## [1.0.6] — 2027-01-01

### Alterado

- Bump de versão para `1.0.6`, sem mudanças no site.

---

## [1.0.5] — 2026-06-21

### Adicionado

- Arquivo `robots.txt`.

### Alterado

- Descrição da página (`meta description`) reescrita.

---

## [1.0.4] — 2026-06-21

### Adicionado

- Guia de deploy em [Cloudflare Pages](README.md#deploy), incluindo fluxo de build e publicação do projeto.
- Arquivo [`public/_headers`](public/_headers) para definir estratégia de cache no ambiente estático.
- Configuração inicial do projeto para Cloudflare Pages em `wrangler.toml`.

### Melhorado

- Nome do projeto em `wrangler.toml` ajustado para `zapzaplink`, alinhando a configuração de deploy com o branding publicado.

### Alterado

- Bump de versão para `1.0.4` em `package.json` e `package-lock.json`.

---

## [1.0.3] — 2026-06-21

### Alterado

- Bump de versão para `1.0.3` em `package.json` e `package-lock.json`.

---

## [1.0.2] — 2026-06-21

### Melhorado

- **Performance:** fontes do Google Fonts carregadas de forma não-bloqueante (`media="print"` + `onload`) para reduzir render-blocking.
- **Performance:** `qrious.min.js` carregado com `defer`, eliminando bloqueio de renderização inicial.
- **Acessibilidade:** cores de texto secundário (`#9AA7A0`) substituídas por `#697870` (contraste 4.64:1, aprovado no WCAG AA) em placeholder, estado vazio do histórico e botão "Limpar".
- **CLS:** `zz-btn-primary` recebeu `min-height: 54px` explícito para reservar espaço antes da hidratação do Alpine, reduzindo layout shift.
- **Performance:** `box-shadow` do botão primário movido para pseudo-elemento `::after` com transição de `opacity`, mantendo a animação no compositor e fora da main thread.

### Corrigido

- Erros de lint: `unicorn/prefer-minimal-ternary`, `unicorn/no-for-loop`, `@typescript-eslint/no-unnecessary-condition`, `@typescript-eslint/no-deprecated` (`execCommand`) e `@typescript-eslint/restrict-template-expressions`.
- Removido fallback `document.execCommand('copy')` (depreciado); `navigator.clipboard` é universal nos targets modernos.
- Verificação de `navigator.share` corrigida para `'share' in navigator` (evitava falso positivo do lint).

---

## [1.0.1] — 2026-06-21

### Adicionado

- **Versão dinâmica:** número de versão no header sincronizado automaticamente com `package.json` via `define` do Vite (`__APP_VERSION__`), sem mais valor fixo em HTML.
- **Máscara de telefone:** função `maskPhone` aplicada em tempo real no input, formatando como `(XX) XXXXX-XXXX` (celular) ou `(XX) XXXX-XXXX` (fixo), com restauração correta do cursor.
- Testes unitários para `maskPhone` (7 casos) em `phone.test.ts`.

### Melhorado

- `toWaUrl` aceita parâmetro `message` opcional, gerando links com `?text=` quando preenchido.
- `maskPhoneGeneric` para países não-BR (agrupamento a cada 3 dígitos).

---

## [1.0.0] — 2026-06-21

### Adicionado

- **Redesign completo** seguindo o design handoff em esmeralda (Space Grotesk + Manrope, paleta `#0B6B4A → #16A36F`).
- **Seletor de país** com dropdown (BR, US, PT, AR, MX, ES, CO, GB); máscara de input adaptada por país.
- **Campo de mensagem opcional** expansível com textarea; gera link com `?text=encodeURIComponent(msg)`.
- **Histórico de links** persistido em `localStorage` (chave `zzlink_history`, máx. 20 itens, sem duplicatas). Exibe tempo relativo ("agora", "há N min", "há N h", "ontem", dd/mm) e permite copiar ou excluir individualmente.
- **Download PNG do QR Code** via botão "Baixar PNG" no modal.
- **Layout de duas colunas** responsivo (Generator + History), empilhando em telas estreitas.
- Animações de entrada: `zzPop`, `zzFade`, `zzModal` com `cubic-bezier(.2,.8,.2,1)`.
- Indicador de status pulsante no card de resultado ("SEU LINK ESTÁ PRONTO").

### Melhorado

- QR Code migrado de `qrcode` (npm) para **QRious** (CDN), com `fg: #0F1E18`, `240×240px`, nível `M`.
- CSS próprio (`zz-*`) substituindo o Tailwind CDN: tokens de design documentados como variáveis de escopo.
- Header fixo com efeito de vidro (`backdrop-filter: blur(8px)`).
- Fundo da página com gradiente radial verde (`radial-gradient`).

---

## [0.2.0] — 2026-06-21

### Adicionado

- Migração visual para **Tailwind CSS** via CDN com config customizada (cores `wa-dark`, `wa-mid`, `wa-bright`, `wa-pale`).
- Alpine.js integrado via npm (`alpinejs` + `@alpinejs/focus`) em substituição ao CDN.

### Melhorado

- QR Code reescrito usando a lib `qrcode` npm com `canvas`, substituindo manipulação de DOM.
- `@alpinejs/focus` adicionado para gestão de foco no modal (`x-trap`).

---

## [0.1.0] — 2026-06-19

### Adicionado

- Estrutura inicial do projeto com Vite + TypeScript + ESLint (flat config).
- `.editorconfig`, `README.md`, `LICENSE` (MIT).
- Módulos base:
  - `src/phone.ts` — `sanitize`, `isValid`, `toWaUrl` (funções puras, sem DOM).
  - `src/toast.ts` — `createToastController` (factory de timer para show/hide).
  - `src/qr.ts` — wrapper do QRCode.js.
  - `src/main.ts` — componente Alpine registrado em `window.zzlink`.
- Testes unitários com Vitest (cobertura V8) para `phone.ts` e `toast.ts`.
- Pre-commit hook (Husky + lint-staged): ESLint fix + Prettier em `.ts` e `.html`.
- Prettier configurado como regra ESLint (`eslint-plugin-prettier`).
- `tsconfig` split em `app` / `node` seguindo padrão recomendado do Vite.
