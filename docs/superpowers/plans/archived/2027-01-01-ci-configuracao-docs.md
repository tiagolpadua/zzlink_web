# CI, configuração e documentação: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma única verificação, `npm run verify`, igual localmente e no CI, e documentação que descreve o código atual.

**Architecture:** Só ferramentas, testes e documentação mudam. O ESLint passa a cobrir todo arquivo TypeScript, e a formatação fica só com o Prettier. O CI chama o mesmo script usado localmente.

**Tech Stack:** Vite 8, TypeScript 6, ESLint 10, Prettier 3, Vitest 4, Playwright 1.66, Alpine.js 3, GitHub Actions.

**Spec:** [2027-01-01-ci-configuracao-docs-design.md](../../specs/archived/2027-01-01-ci-configuracao-docs-design.md)

## Global Constraints

- Nenhuma mudança em `index.html`, `src/style.css` ou no comportamento de `src/*.ts`.
- `engines.node`: `^22.13.0 || >=24`. `.nvmrc` continua `24`.
- Não atualizar versões maiores (TypeScript 7, Vitest 5, unicorn 81, lint-staged 17).
- Cada tarefa termina com `npm run verify` passando. Não fazer push.

## Review Focus

1. Commit que só altera um CSS ou um teste em `e2e/`: o hook de pre-commit formata e verifica o arquivo. (Tarefa 1)
2. Relatórios do Playwright (`playwright-report/`) gerados após uma falha: lint e formatação os ignoram. (Tarefa 1)
3. Aviso do ESLint, não erro: o `verify` falha também. (Tarefa 1)
4. Alpine novo muda foco ou transições do modal: os testes de navegador continuam passando. (Tarefa 2)
5. Clone novo seguindo só o README: todos os comandos citados existem e funcionam. (Tarefa 4)

---

### Task 1: Lint e formatação em todo o projeto

**Files:**
- Modify: `package.json`, `package-lock.json`, `eslint.config.ts`, `.prettierignore`, `tsconfig.node.json`, `e2e/interface.spec.ts`, `e2e/phone.spec.ts`, `e2e/qr.spec.ts`

**Interfaces:**
- Produces: `npm run lint` e `npm run format:check` cobrindo todos os `.ts`; `npm run verify` inalterado na forma.

- [ ] **Step 1: Criar a branch e registrar os documentos**

```bash
git switch -c chore/ci-configuracao-docs
git add docs/superpowers
git commit -m "docs: add design and plan for CI, config and docs"
```

- [ ] **Step 2: Ver a falha atual**

Run: `npx eslint . --max-warnings 0`
Expected: FAIL, com erros em `e2e/` e `eslint.config.ts`.

- [ ] **Step 3: Configurar**

`npm uninstall eslint-plugin-prettier`. Em `package.json`:

```json
"private": true,
"type": "module",
"engines": { "node": "^22.13.0 || >=24" },
"scripts": {
  "lint": "eslint . --max-warnings 0",
  "lint:fix": "eslint . --fix",
  "format": "prettier --write \"**/*.{ts,css}\" index.html",
  "format:check": "prettier --check \"**/*.{ts,css}\" index.html"
},
"lint-staged": {
  "*.ts": ["eslint --fix --max-warnings 0", "prettier --write"],
  "*.css": ["prettier --write"],
  "index.html": ["prettier --write"]
}
```

- `eslint.config.ts`: remover o plugin do Prettier e sua regra, mantendo `prettierConfig`; o bloco "Source files" passa a valer para `**/*.ts`; acrescentar `playwright-report/` e `test-results/` aos `ignores`.
- `.prettierignore`: acrescentar as mesmas duas pastas.
- `tsconfig.node.json`: `ES2023` vira `ES2024` em `lib`, por causa de `Promise.withResolvers`.

- [ ] **Step 4: Corrigir os testes em `e2e/` sem mudar o que verificam**

- Tipos de retorno nos auxiliares: `Locator` para os que localizam, `Promise<void>` para `generate` e `open`, `Promise<string>` para `pixels`.
- Valores aguardados vão para uma constante antes do acesso: `label` (texto de Copiar), `file` (download) e `response` (chunk carregado).
- `qr.spec.ts`: `const gate = Promise.withResolvers<unknown>()`, com `gate.promise` e `gate.resolve(null)`, no lugar de `release`.
- `phone.spec.ts`, em `paste`, manter `execCommand` com esta justificativa:

```ts
// The only way to insert text at the caret, as a paste does, without the shared clipboard
// eslint-disable-next-line @typescript-eslint/no-deprecated
```

- [ ] **Step 5: Verificar**

Run: `npm run format && npm run verify`
Expected: PASS, 66 testes unitários e 32 de navegador. O aviso do Vite sobre `configLoader: 'native'` não aparece mais.

- [ ] **Step 6: Provar que um aviso reprova e que o hook cobre `e2e/` e CSS**

Criar `e2e/tmp.ts` com `export const f = () => 1;` e `src/tmp.css` com `a{color:red}`, adicionar os dois ao índice e rodar `npx lint-staged`.
Expected: FAIL por `explicit-function-return-type` em `e2e/tmp.ts`.
Depois, só com o CSS no índice, rodar de novo. Expected: PASS, e `src/tmp.css` formatado. Remover os dois arquivos do índice e do disco.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json eslint.config.ts .prettierignore tsconfig.node.json e2e
git commit -m "chore: lint and format every TypeScript and CSS file"
```

---

### Task 2: Atualizar bibliotecas

**Files:**
- Modify: `package.json`, `package-lock.json`, `src/main.ts` (só se os tipos exigirem)
- Delete: `src/alpine.d.ts`

- [ ] **Step 1: Ver a falha atual**

Run: `npm audit`
Expected: 3 vulnerabilidades moderadas, todas do Vitest.

- [ ] **Step 2: Atualizar**

```bash
npm install alpinejs@^3.17.6 @alpinejs/focus@^3.17.6
npm install -D vitest@^4.1.12 @vitest/coverage-v8@^4.1.12 @types/alpinejs @types/alpinejs__focus
git rm src/alpine.d.ts
```

- [ ] **Step 3: Verificar**

Run: `npm audit && npm run verify`
Expected: `found 0 vulnerabilities`; `verify` PASS. O JS principal cresce cerca de 3 kB comprimidos, por causa do Alpine novo.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json src
git commit -m "chore: update Alpine and Vitest and use the published Alpine types"
```

---

### Task 3: CI com a mesma verificação local

**Files:**
- Modify: `.github/workflows/ci.yml`

- [ ] **Step 1: Alterar o workflow**

- `permissions: contents: read` no nível do workflow.
- Passos do job: checkout, setup-node, `npm ci`, `npx playwright install --with-deps chromium`, `npm run verify`. Os passos separados de lint, teste e build saem.

- [ ] **Step 2: Verificar**

Run: `npx prettier --check .github/workflows/ci.yml && npm ci && npm run verify`
Expected: PASS. A execução real no GitHub só acontece após o push.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: run the verify script with read-only permissions"
```

---

### Task 4: Documentação e pastas

**Files:**
- Modify: `README.md`, `CLAUDE.md`, `CHANGELOG.md`, `REVIEW.md`
- Move: `design_handoff_zzlink/` → `docs/design_handoff_zzlink/` (com `git mv`)

- [ ] **Step 1: `README.md`**

- Primeira frase: número de telefone, sem restringir ao Brasil.
- "Geração automática do link ao digitar" vira geração ao clicar em "Gerar link" ou pressionar Enter. Citar também mensagem opcional, histórico e download do QR.
- Stack e "Como funciona": Alpine.js e `qrcode` vêm do npm, e o `qrcode` carrega só ao abrir o modal. Remover "Zero dependências de runtime" e as menções a CDN e QRCode.js. Citar Playwright.
- Scripts: lint e formatação cobrem todo o projeto; `npx playwright install chromium` antes do primeiro `verify`.
- Pré-requisito: Node.js 22.13+ ou 24+.
- Estrutura: incluir `e2e/`, `docs/` e `playwright.config.ts`.
- Deploy: recomendar trabalhar por Pull Request, porque o Cloudflare publica todo push na `main` sem esperar o CI.

- [ ] **Step 2: `CLAUDE.md`**

- Alpine e `qrcode` importados do npm; remover a seção "CDN globals".
- `AlpineThis` vira `ZZLinkData`; só `$watch` é declarado ali.
- Tabela de módulos: `phone.ts` com `parsePhoneInput`, que nunca corta dígitos e recusa o que é ambíguo; `qr.ts` com import sob demanda; `style.css` sem `--green`, com as cores do handoff.
- ESLint sem `eslint-plugin-prettier`, cobrindo todo o projeto; hook em `.ts`, `.css` e `index.html`.
- Testes: unitários para os módulos puros e Playwright, em `e2e/`, para a ligação com o Alpine e o QR. Antes de concluir uma mudança, rodar `npm run verify`.

- [ ] **Step 3: `CHANGELOG.md`**

- `[1.0.6] — 2027-01-01`: só mudança de versão.
- `[1.0.5] — 2026-06-21`: descrição da página (`meta description`) e `robots.txt`.
- Em "Não lançado", "Alterado": CI com `npm run verify`, bibliotecas atualizadas, lint e formatação em todo o projeto.

- [ ] **Step 4: Mover a pasta e atualizar o `REVIEW.md`**

`git mv design_handoff_zzlink docs/design_handoff_zzlink`. No `REVIEW.md`, remover a seção "Entrega 2" e atualizar a tabela de verificações e o commit de referência.

- [ ] **Step 5: Verificar**

Run: `grep -rnE "CDN|QRCode\.js|QRious|AlpineThis|--green|Zero (dep|runtime)|eslint-plugin-prettier|ao digitar" README.md CLAUDE.md`
Expected: nenhuma saída.

Run: `grep -ohE "npm run [a-z:]+" README.md CLAUDE.md | sort -u`
Expected: todos os scripts existem em `package.json`.

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add README.md CLAUDE.md CHANGELOG.md REVIEW.md docs/design_handoff_zzlink
git commit -m "docs: describe the current stack, checks and deploy flow"
```
