# Acessibilidade, segurança e SEO: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site utilizável com teclado, leitor de tela e telas de 320px, com política de segurança restrita, ícone próprio, prévia ao compartilhar e página 404.

**Architecture:** O Alpine passa para a versão compatível com CSP. Os cabeçalhos de `public/_headers` são lidos pelo `vite preview`, então os testes de navegador rodam sob a política publicada. O restante muda em `index.html`, `src/style.css` e nos métodos da lista de países em `src/main.ts`.

**Tech Stack:** Vite 8, TypeScript 6, `@alpinejs/csp` 3.17, Fontsource, Playwright 1.66, `@axe-core/playwright`.

**Spec:** [2027-01-01-acessibilidade-seguranca-seo-design.md](../../specs/archived/2027-01-01-acessibilidade-seguranca-seo-design.md)

## Global Constraints

- Trabalhar na worktree `.worktrees/acessibilidade-seguranca-seo`, branch `feat/acessibilidade-seguranca-seo`. Sem push.
- Política sem `unsafe-eval`, `unsafe-inline` ou domínios externos. Nenhum `style=""`, `onload=""` ou script embutido no HTML.
- Expressões no HTML sem `?.`, arrow function ou template literal: o Alpine para CSP não as aceita.
- Contraste mínimo de texto: 4,5:1.
- Texto da interface em português; comentários no código em inglês.
- O fluxo de gerar links não muda: os 32 testes de navegador atuais continuam passando.
- Cada tarefa termina com `npm run verify` passando.

## Review Focus

1. Expressão que só é avaliada em um estado raro (aviso de erro, histórico vazio de novo): não pode quebrar sob a política. (Tarefa 1)
2. Fechar a lista de países com Tab ou clicando em outro lugar: o foco segue para onde a pessoa foi, sem voltar ao botão. (Tarefa 4)
3. Baixar o QR Code em tela pequena: o PNG continua com 240×240. (Tarefa 5)
4. Mensagem longa e histórico cheio em 320px: nada passa da tela. (Tarefa 5)
5. Endereço inexistente com várias barras, como `/a/b/c`: a 404 carrega estilo e ícone. (Tarefa 6)

---

### Task 1: Política de segurança e fontes locais

**Files:**
- Create: `e2e/test.ts`, `e2e/security.spec.ts`, `src/alpine-csp.d.ts`
- Modify: `package.json`, `package-lock.json`, `public/_headers`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/style.css`, `e2e/interface.spec.ts`, `e2e/phone.spec.ts`, `e2e/qr.spec.ts`

**Interfaces:**
- Produces: `test` e `expect` exportados por `e2e/test.ts`, usados por todos os testes seguintes; `vite preview` respondendo com os cabeçalhos da regra `/*` de `public/_headers`.

- [ ] **Step 1: Preparar**

```bash
npm ci
git add docs/superpowers
git commit -m "docs: add design and plan for accessibility, security and SEO"
```

- [ ] **Step 2: Escrever os testes**

`e2e/test.ts` estende o `test` do Playwright com uma fixture automática. Ela reprova o teste se houver `pageerror`, ou mensagem no console que contenha `Content Security Policy` ou `Alpine`. Outros erros de console ficam de fora, porque `qr.spec.ts` bloqueia um arquivo de propósito. Todos os testes em `e2e/` passam a importar `test` e `expect` daqui.

`e2e/security.spec.ts`:

```ts
test('serves the published security policy', async ({ page }) => {
  const response = await page.goto('/')
  const policy = response?.headers()['content-security-policy'] ?? ''
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).not.toContain('unsafe')
})

test('requests nothing from other sites', async ({ page, baseURL }) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL ?? '')) external.push(r.url())
  })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  expect(external).toEqual([])
  expect(await page.evaluate(() => document.fonts.check('16px "Manrope Variable"'))).toBe(true)
})
```

Mais um teste, `rare states work under the policy`: com a cópia falhando (`navigator.clipboard.writeText` rejeitando), o aviso de erro aparece; excluir o único item do histórico volta a mostrar "Nenhum link ainda".

- [ ] **Step 3: Aplicar só os cabeçalhos e ver a falha**

`public/_headers`, antes das regras atuais:

```
# Security policy. `vite preview` sends these headers too, so the browser tests run under them
/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

`vite.config.ts`: `readHeaders(path: string): Record<string, string>` lê a regra `/*`, e o resultado vai em `preview.headers`. Lançar erro se a regra não existir. `build.assetsInlineLimit: 0`, para fontes e ícones pequenos não virarem `data:`.

Run: `npm run build && npx playwright test --timeout 5000 --max-failures 5`
Expected: FAIL, com bloqueios de `unsafe-eval` e de estilos embutidos.

- [ ] **Step 4: Trocar o Alpine e as fontes**

```bash
npm uninstall alpinejs
npm install @alpinejs/csp@^3.17.6 @fontsource-variable/manrope @fontsource-variable/space-grotesk
```

- `src/alpine-csp.d.ts`: o módulo `@alpinejs/csp` reexporta o tipo padrão de `alpinejs` (`@types/alpinejs` continua).
- `src/main.ts`: `window.zzlink = function` vira `Alpine.data('zzlink', function …)`; sai a declaração global de `Window`.
- `src/style.css`: `@import` das duas fontes; famílias `'Manrope Variable'` e `'Space Grotesk Variable'`.
- `index.html`: saem os links e o `noscript` do Google Fonts e o `style` do canvas, que vai para o CSS. `result?.link` e `result?.display` viram `result ? result.link : ''` e `result ? result.display : ''`.

- [ ] **Step 5: Verificar**

Run: `npm run verify`
Expected: PASS, com os testes antigos e os três novos.

- [ ] **Step 6: Commit**

```bash
git add -A package.json package-lock.json public vite.config.ts index.html src e2e
git commit -m "feat: enforce a strict content security policy and self-host fonts"
```

---

### Task 2: Cores com contraste suficiente

**Files:**
- Create: `e2e/accessibility.spec.ts`
- Modify: `package.json`, `package-lock.json`, `src/style.css`

**Interfaces:**
- Consumes: `test` e `expect` de `e2e/test.ts`.
- Produces: `expectNoViolations(page: Page): Promise<void>` em `e2e/accessibility.spec.ts`.

- [ ] **Step 1: Escrever os testes**

`npm install -D @axe-core/playwright`. Os testes usam `reducedMotion: 'reduce'` e só medem depois que `document.getAnimations()` esvazia.

- `no violations in any state`: `expectNoViolations` roda o axe com as regras WCAG 2.1 A e AA e espera lista vazia. Estados: início, lista de países aberta, número inválido, resultado com mensagem aberta, "Copiado!", aviso de erro e modal do QR.
- `gradient buttons keep the contrast`: o axe não mede gradientes. Calcular o contraste do texto de "Gerar link" com cada cor do `background-image` exibido e esperar ≥ 4,5.

- [ ] **Step 2: Ver a falha**

Run: `npm run build && npx playwright test e2e/accessibility.spec.ts`
Expected: FAIL em `color-contrast` e no gradiente. Também falham regras de rótulo, resolvidas na Tarefa 3: nesta tarefa, limitar o axe a `color-contrast`.

- [ ] **Step 3: Aplicar as cores**

| Seletor | Valor |
|---|---|
| `.zz-action-btn--filled` / hover | `#0e875c` / `#0b6b4a` |
| `.zz-btn-copy--done` | `#0b6b4a` |
| `.zz-btn-primary` | `linear-gradient(160deg, #0e875c, #0b6b4a)` |
| `.zz-dropdown-dial`, `.zz-wordmark-sub` | `#5c6b62` |
| `.zz-toast--error` (texto) | `#b92323` |

Outro texto que o axe acusar recebe a cor mais próxima da paleta que passe, registrada no relatório da tarefa.

- [ ] **Step 4: Verificar e commitar**

Run: `npm run verify`
Expected: PASS.

```bash
git add package.json package-lock.json src/style.css e2e
git commit -m "fix: give every text enough contrast"
```

---

### Task 3: Rótulos, erro e movimento

**Files:**
- Modify: `index.html`, `src/style.css`, `e2e/accessibility.spec.ts`

- [ ] **Step 1: Escrever os testes**

- `the error belongs to the phone field`: após gerar com o campo vazio, `toHaveAttribute('aria-invalid', 'true')` e `toHaveAccessibleDescription` com o texto do erro; após digitar, `aria-invalid` é `false`.
- `the message has a label`: o botão informa `aria-expanded` `false` e depois `true`; `getByLabel('Mensagem', { exact: true })` aceita texto.
- `history buttons name their number`: `Copiar link de +55 (11) 91234-5678` e `Excluir link de …`, com o número como exibido no item.
- `reduced motion turns animations off`: com `reducedMotion: 'reduce'`, `.zz-result-pulse` tem `animation-name` `none`.
- O axe passa a rodar com todas as regras A e AA.

- [ ] **Step 2: Ver a falha**

Run: `npm run build && npx playwright test e2e/accessibility.spec.ts`
Expected: FAIL nos quatro testes novos.

- [ ] **Step 3: Implementar**

- Telefone: `:aria-invalid="error ? 'true' : 'false'"` e `:aria-describedby="error ? 'phone-error' : null"`; o erro recebe `id="phone-error"`.
- Mensagem: `id="message"` e `aria-label="Mensagem"`; no botão, `aria-controls="message"` e `:aria-expanded`.
- Histórico: `:aria-label="'Copiar link de ' + h.display"` e equivalente em Excluir.
- SVGs decorativos: `aria-hidden="true"`.
- CSS: `@media (prefers-reduced-motion: reduce)` desliga `animation` e `transition` de tudo, com `!important`, porque o Alpine aplica transições no próprio elemento.

- [ ] **Step 4: Verificar e commitar**

Run: `npm run verify`
Expected: PASS.

```bash
git add index.html src/style.css e2e
git commit -m "feat: label the message, link the error and respect reduced motion"
```

---

### Task 4: Lista de países com teclado

**Files:**
- Modify: `src/main.ts`, `index.html`, `src/style.css`, `e2e/accessibility.spec.ts`

**Interfaces:**
- Produces, em `ZZLinkState`: `closeCountries(shouldRefocus: boolean): void` e `onCountryKey(event: KeyboardEvent): void`.

- [ ] **Step 1: Escrever os testes**

- `the country button says which country is selected`: nome acessível `País: Brasil, +55`.
- `arrows move through the countries`: abrir com Enter foca "Brasil"; ↓ foca "Estados Unidos"; End foca "Reino Unido"; ↓ no último não sai dele; Home volta a "Brasil"; ↑ no primeiro não sai dele.
- `Enter and Space choose a country`: a lista fecha, o botão mostra o DDI e recebe o foco.
- `Escape closes the list and returns to the button`: o país não muda.
- `Tab leaves the list`: a lista fecha e o foco vai para o campo de telefone.
- `clicking the phone field closes the list and keeps the focus there`.

- [ ] **Step 2: Ver a falha**

Run: `npm run build && npx playwright test e2e/accessibility.spec.ts -g "countr|list"`
Expected: FAIL.

- [ ] **Step 3: Implementar**

- Ao abrir, focar a opção selecionada em `$nextTick` (declarar em `ZZLinkData`). Tirar `x-transition` da lista: a animação em CSS já existe, e só elemento visível recebe foco.
- Opções com `tabindex="-1"`. `@keydown="onCountryKey($event)"` na lista: ↑, ↓, Home e End com `preventDefault()`. Enter e Espaço já acionam o clique do botão.
- Tab: `closeCountries(true)` sem `preventDefault()`. O foco volta ao botão, e o navegador segue dali para o telefone.
- `selectCountry` e o Esc global chamam `closeCountries(true)`, o Esc só se a lista estiver aberta. `@click.outside` chama `closeCountries(false)`, que nada faz com a lista fechada.
- Opção focada com o mesmo fundo do hover e contorno visível.

- [ ] **Step 4: Verificar e commitar**

Run: `npm run verify`
Expected: PASS, inclusive "Escape keeps the focus when nothing is open".

```bash
git add src index.html e2e
git commit -m "feat: make the country list usable with the keyboard"
```

---

### Task 5: Telas de 320px

**Files:**
- Create: `e2e/small-screen.spec.ts`
- Modify: `src/style.css`

- [ ] **Step 1: Escrever os testes**

Com viewport 320×640, `expectFits(page)` confere que `document.documentElement.scrollWidth` é no máximo 320 e que nenhum botão, cartão, modal ou canvas visível passa da tela ou corta o próprio texto.

- `the page fits in every state`: início, lista aberta, mensagem de 500 caracteres com resultado, histórico com 20 itens.
- `the QR modal fits and the download keeps its size`: `expectFits` com o modal aberto; o PNG baixado tem 240×240 (bytes 16 a 23 do arquivo).

- [ ] **Step 2: Ver a falha**

Run: `npm run build && npx playwright test e2e/small-screen.spec.ts`
Expected: FAIL: o cartão tem 340px, e o modal do QR não cabe.

- [ ] **Step 3: Implementar**

- `.zz-card-generator` e `.zz-card-history`: `min-width: 0`, mantendo a base flexível que coloca os cartões lado a lado em telas largas.
- `.zz-actions`: `grid-template-columns: repeat(auto-fit, minmax(132px, 1fr))`.
- Canvas do QR: `max-width: 100%` e `height: auto !important`, porque a biblioteca fixa 240px no próprio elemento. Só a exibição muda.

- [ ] **Step 4: Verificar e commitar**

Run: `npm run verify`
Expected: PASS. Conferir também em 1280px que os cartões continuam lado a lado e os três botões na mesma linha.

```bash
git add src/style.css e2e
git commit -m "fix: fit 320px screens"
```

---

### Task 6: Ícone, compartilhamento e 404

**Files:**
- Create: `public/favicon.svg`, `public/apple-touch-icon.png`, `public/og.png`, `docs/brand/og.html`, `docs/brand/apple-touch-icon.html`, `404.html`, `e2e/seo.spec.ts`
- Modify: `index.html`, `src/style.css`, `vite.config.ts`, `package.json`, `.prettierignore`

- [ ] **Step 1: Escrever os testes**

- `has an icon and a sharing preview`: `/favicon.svg`, `/apple-touch-icon.png` e `/og.png` respondem com tipo de imagem; `og.png` tem 1200×630; `og:image` é `https://zapzaplink.pages.dev/og.png`; `canonical` e `og:url` são `https://zapzaplink.pages.dev/`; a descrição contém "número".
- `unknown addresses answer 404`: `/a/b/c` responde 404.
- `the 404 page leads home`: `/404.html` mostra o `h1` "Página não encontrada" e o link "Ir para o início", que abre a página principal; todo `src` e `href` interno começa com `/`.

- [ ] **Step 2: Ver a falha**

Run: `npm run build && npx playwright test e2e/seo.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Desenhar o ícone**

`public/favicon.svg`, `viewBox="0 0 830 830"`, a partir de `/Volumes/LEXAR_1TB/git/zaplink/assets/icon/icon.png` (só leitura): círculo de centro (414, 409) e raio 392; cauda por (87, 622), (37, 790), (55, 808) e (219, 745); seta por (325, 240), (610, 178), (588, 494), (508, 402), (284, 617), (213, 545) e (424, 321), com cantos arredondados por `stroke-linejoin="round"`. Cores medidas no centro das áreas do PNG.

Colocar o original e o SVG lado a lado, em 400px e em 32px, e ajustar até a silhueta coincidir.

- [ ] **Step 4: Gerar as imagens**

`docs/brand/og.html` (1200×630: fundo do site, ícone, "ZZLink" e "Gerar link do WhatsApp") e `docs/brand/apple-touch-icon.html` (180×180, fundo branco opaco), com as fontes de `node_modules`.

```bash
npx playwright screenshot --viewport-size=1200,630 "file://$PWD/docs/brand/og.html" public/og.png
npx playwright screenshot --viewport-size=180,180 "file://$PWD/docs/brand/apple-touch-icon.html" public/apple-touch-icon.png
```

- [ ] **Step 5: Implementar as páginas**

- `index.html`: ícones, `canonical`, `theme-color` `#0b6b4a`, Open Graph (`type`, `locale` `pt_BR`, `site_name`, `title`, `description`, `url`, `image` com largura, altura e texto alternativo) e `twitter:card` `summary_large_image`. "numero" vira "número". No topo, `<img src="/favicon.svg" alt="" width="38" height="38">` no lugar do quadrado com gradiente.
- `404.html`: `noindex`, estilo de `/src/style.css`, sem script.
- `vite.config.ts`: `appType: 'mpa'` e `404.html` como segunda entrada do build.
- `format` e `format:check`: `404.html` junto de `index.html`; o mesmo no lint-staged.

- [ ] **Step 6: Verificar e commitar**

Run: `npm run verify`
Expected: PASS.

```bash
git add public docs/brand 404.html index.html src/style.css vite.config.ts package.json .prettierignore e2e
git commit -m "feat: add the app icon, sharing preview and a 404 page"
```

---

### Task 7: Documentação

**Files:**
- Modify: `README.md`, `AGENTS.md`, `CHANGELOG.md`, `REVIEW.md`, `docs/design_handoff_zzlink/README.md`
- Move: este plano e o design para `archived/`, corrigindo os links relativos

- [ ] **Step 1: Atualizar**

- `AGENTS.md`: `@alpinejs/csp` e a sintaxe que ele não aceita; componente por `Alpine.data`; política em `public/_headers`, também usada nos testes; `e2e/test.ts`; `404.html`; como regerar as imagens de `docs/brand/`.
- `README.md`: dependências, estrutura, e os passos de "Antes e depois de publicar" abaixo na seção de deploy.
- `CHANGELOG.md`, em "Não lançado": o que muda para quem usa o site, a segurança e as correções.
- Handoff: paleta e cores trocadas, com a nota de que mudaram por contraste, e o ícone novo.
- `REVIEW.md`: remover a seção "Entrega 3" e atualizar a tabela de verificações.

- [ ] **Step 2: Verificar e commitar**

Run: `grep -rnE "window\.zzlink|fonts\.googleapis|16A36F|15A371" README.md AGENTS.md index.html src`
Expected: só usos decorativos do verde em `src/style.css`, nunca como cor ou fundo de texto.

Run: `npm run verify`
Expected: PASS.

```bash
git add README.md AGENTS.md CHANGELOG.md REVIEW.md docs
git commit -m "docs: describe the security policy, icon and accessibility rules"
```

---

## Antes e depois de publicar

Dependem do Cloudflare e ficam com quem publica:

1. Antes: no painel do Cloudflare Pages, ver se o Web Analytics está ligado. A política bloqueia o script dele: desligar, ou liberar o domínio em `_headers`.
2. Depois: um endereço inexistente responde 404, e a resposta da página inicial traz `Content-Security-Policy`.
3. Depois: compartilhar o endereço no WhatsApp e conferir a prévia.
