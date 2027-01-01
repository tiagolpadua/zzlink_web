# Comportamento e QR: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O ZZLink nunca gera em silêncio um link para outro número, e os bugs de interface e do QR ficam corrigidos e cobertos por testes de navegador.

**Architecture:** A detecção de DDI é uma função pura em `src/phone.ts`; o componente Alpine em `src/main.ts` só traduz o resultado para estado. O QR passa a usar o pacote `qrcode`, importado sob demanda em `src/qr.ts`. Playwright testa o build servido por `vite preview`.

**Tech Stack:** Vite 8, TypeScript 6, Alpine.js 3, `qrcode` 1.5, Vitest 4, `@playwright/test` 1.66.

**Spec:** [2027-01-01-comportamento-e-qr-design.md](../../specs/archived/2027-01-01-comportamento-e-qr-design.md)

## Global Constraints

- Node 24 (`.nvmrc`). A única dependência nova é `@playwright/test`, em `devDependencies`.
- Playwright: só Chromium, testes em `e2e/`, script `npm run test:e2e`.
- QR: 240×240, nível `M`, `#0F1E18` sobre `#ffffff`, `margin: 0` (aparência atual).
- Textos exatos:
  - `Código de país não disponível.`
  - `Número incompleto. Confira o DDD e o número.` (já existe)
  - `Número longo demais. Confira o número.`
  - `Não foi possível gerar o QR Code.`
- Não alterar `README.md`, `CLAUDE.md`, cores, CSP ou a lista de países. Não separar o `main.ts` em módulos.
- Antes de cada commit: `npm run lint`, `npm test` e `npm run build` passam.
- Não fazer push.

## Review Focus

1. Número copiado dos Contatos, com caractere invisível antes do `+` (`U+202A`), ou com prefixo `tel:`: o DDI é reconhecido. (Tarefa 1)
2. Zero de tronco brasileiro, `+55 (011) 91234-5678` ou `011 91234-5678`: o zero é descartado, sem cortar o último dígito. (Tarefa 1)
3. DDI válido seguido de dígitos demais, como dois números colados juntos: erro, nunca número cortado. (Tarefas 1 e 2)
4. Erro de DDI desconhecido seguido da escolha manual de um país: campo e erro são limpos. (Tarefa 2)
5. Fechar o QR durante o carregamento e abrir para outro link: só o QR novo aparece. (Tarefa 4)

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/phone.ts`, `src/phone.test.ts` | Interpretação do que foi digitado ou colado |
| `src/main.ts`, `index.html` | Estado e ligação com a tela |
| `src/qr.ts` | Carregar e desenhar o QR |
| `playwright.config.ts`, `e2e/*.spec.ts` | Testes de navegador |
| `.github/workflows/ci.yml` | Rodar os testes de navegador |

---

### Task 1: Interpretar o DDI

**Files:**
- Modify: `src/phone.ts`
- Test: `src/phone.test.ts`

**Interfaces:**
- Consumes: `sanitize(phone: string): string` e `parseNational(input: string, dial: string, previous?: string): string`, já existentes.
- Produces:

```ts
export type PhoneInput =
  | { kind: 'national'; dial: string; digits: string }
  | { kind: 'incomplete' | 'unknown' | 'tooLong'; text: string }

export function parsePhoneInput(
  input: string,
  dial: string, // DDI do país selecionado
  dials: readonly string[], // todos os DDIs da lista
  previous = '', // dígitos nacionais antes desta entrada
): PhoneInput
```

- [ ] **Step 1: Criar a branch e registrar os documentos**

```bash
git switch -c fix/comportamento-e-qr
git add docs/superpowers
git commit -m "docs: add design and plan for behavior and QR fixes"
```

- [ ] **Step 2: Escrever os testes que falham**

```ts
const DIALS = ['55', '1', '351', '54', '52', '34', '57', '44']

describe('parsePhoneInput', () => {
  it.each([
    ['+55 11 91234-5678', '55', '11912345678'],
    ['+1 202 555 0123', '1', '2025550123'],
    ['+351 912 345 678', '351', '912345678'],
    ['+54 9 11 1234-5678', '54', '91112345678'],
    ['+52 55 1234 5678', '52', '5512345678'],
    ['+34 612 345 678', '34', '612345678'],
    ['+57 300 123 4567', '57', '3001234567'],
    ['+44 7400 123456', '44', '7400123456'],
    ['001 202 555 0123', '1', '2025550123'],
    ['(00) 1', '1', ''], // "001" digitado com a máscara BR
    ['\u202A+1 202 555 0123\u202C', '1', '2025550123'],
    ['tel:+12025550123', '1', '2025550123'],
    ['+55 (011) 91234-5678', '55', '11912345678'],
  ])('detects the country of %s', (input, dial, digits) => {
    expect(parsePhoneInput(input, '55', DIALS)).toEqual({ kind: 'national', dial, digits })
  })

  it.each(['+', '+3', '+35', '00', '+4'])('waits for the rest of %s', (text) => {
    expect(parsePhoneInput(text, '55', DIALS)).toEqual({ kind: 'incomplete', text })
  })

  it('reports a country code outside the list', () => {
    const text = '+49 1512 3456789'
    expect(parsePhoneInput(text, '55', DIALS)).toEqual({ kind: 'unknown', text })
  })

  it('never truncates a number that has a country code', () => {
    const text = '+55 11 91234-5678 / 11 98765-4321'
    expect(parsePhoneInput(text, '55', DIALS)).toEqual({ kind: 'tooLong', text })
  })

  it('uses the selected country when there is no prefix', () => {
    expect(parsePhoneInput('912 345 678', '351', DIALS)).toEqual({
      kind: 'national',
      dial: '351',
      digits: '912345678',
    })
  })
})
```

Em `describe('parseNational')`:

```ts
it('drops the Brazilian trunk zero', () => {
  expect(parseNational('011 91234-5678', '55')).toBe('11912345678')
  expect(parseNational('0', '55')).toBe('0')
  expect(parseNational('00', '55')).toBe('00')
})
```

- [ ] **Step 3: Ver falhar**

Run: `npx vitest run src/phone.test.ts`
Expected: FAIL, `parsePhoneInput is not a function` e o teste do zero de tronco.

- [ ] **Step 4: Implementar em `src/phone.ts`**

- Há prefixo internacional quando o primeiro caractere entre dígitos e `+` é `+` (`/^[^\d+]*\+/`), ou quando `sanitize(input)` começa com `00`.
- Retirado o prefixo: DDI da lista que inicia os dígitos → país; dígitos que iniciam algum DDI, ou nenhum dígito → `incomplete`; senão → `unknown`. `text` é sempre o `input` original.
- Com país encontrado, descartar o zero de tronco (só Brasil) e comparar com o limite já existente (11 no Brasil, 15 nos demais): acima dele → `tooLong`.
- Sem prefixo, delegar a `parseNational` com `dial` e `previous`.
- Zero de tronco em `parseNational`, só Brasil, antes do corte: remover `/^0(?=[1-9])/`. Preservar `0` e `00` permite continuar digitando `00`.

- [ ] **Step 5: Ver passar**

Run: `npx vitest run src/phone.test.ts`
Expected: PASS, incluindo todos os testes anteriores de `parseNational`.

- [ ] **Step 6: Commit**

```bash
git add src/phone.ts src/phone.test.ts
git commit -m "feat: detect the country code of typed and pasted numbers"
```

---

### Task 2: Ligar o DDI à tela e criar os testes de navegador

**Files:**
- Create: `playwright.config.ts`, `e2e/phone.spec.ts`
- Modify: `src/main.ts` (`onPhoneInput`, `formattedPhone`, `selectCountry`, `generate`, `clearInput`), `index.html` (botão limpar), `package.json`, `tsconfig.node.json`, `.gitignore`, `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `parsePhoneInput` e `PhoneInput` da Tarefa 1.
- Produces: estado `pendingText: string` no componente (texto com DDI não resolvido, ou `''`); `npm run test:e2e`.

- [ ] **Step 1: Configurar o Playwright**

```bash
npm install -D @playwright/test@^1.66.1
npx playwright install chromium
```

- `playwright.config.ts`: `testDir: 'e2e'`, um projeto com `devices['Desktop Chrome']`, `baseURL` `http://localhost:4173`, `webServer` com `npm run preview` nessa URL e `reuseExistingServer: false`, para nunca testar um servidor antigo.
- `package.json`: `"test:e2e": "playwright test"`.
- `tsconfig.node.json`: incluir `playwright.config.ts` e `e2e`; acrescentar `DOM` em `lib`.
- `.gitignore`: `test-results/` e `playwright-report/`.
- `ci.yml`, depois de Build: `npx playwright install --with-deps chromium`, depois `npm run test:e2e`.

- [ ] **Step 2: Escrever os testes que falham em `e2e/phone.spec.ts`**

```ts
import { test, expect, type Page } from '@playwright/test'

const phone = (page: Page) => page.getByLabel('Número de telefone')
const country = (page: Page) => page.locator('.zz-country-btn')
const link = (page: Page) => page.locator('.zz-result-link')
const error = (page: Page) => page.locator('.zz-error')
const generate = (page: Page) => page.getByRole('button', { name: 'Gerar link' }).click()

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('generates a link for Brazil', async ({ page }) => {
  await phone(page).fill('11912345678')
  await generate(page)
  await expect(link(page)).toHaveText('https://wa.me/5511912345678')
})

test('generates a link for a country picked in the list', async ({ page }) => {
  await country(page).click()
  await page.getByRole('option', { name: 'Portugal' }).click()
  await phone(page).fill('912345678')
  await generate(page)
  await expect(link(page)).toHaveText('https://wa.me/351912345678')
})

test('switches country when a number with country code is pasted', async ({ page }) => {
  await phone(page).fill('+1 202 555 0123')
  await expect(country(page)).toContainText('+1')
  await expect(phone(page)).toHaveValue('202 555 012 3')
  await generate(page)
  await expect(link(page)).toHaveText('https://wa.me/12025550123')
})

for (const typed of ['+351912345678', '00351912345678']) {
  test(`switches country while typing ${typed}`, async ({ page }) => {
    await phone(page).pressSequentially(typed)
    await expect(country(page)).toContainText('+351')
    await generate(page)
    await expect(link(page)).toHaveText('https://wa.me/351912345678')
  })
}

test('keeps an incomplete country code and refuses to generate', async ({ page }) => {
  await phone(page).pressSequentially('+35')
  await expect(phone(page)).toHaveValue('+35')
  await expect(error(page)).toBeHidden()
  await generate(page)
  await expect(error(page)).toHaveText('Número incompleto. Confira o DDD e o número.')
  await expect(link(page)).toBeHidden()
})

for (const [text, message] of [
  ['+49 1512 3456789', 'Código de país não disponível.'],
  ['+55 11 91234-5678 / 11 98765-4321', 'Número longo demais. Confira o número.'],
]) {
  test(`refuses ${text}`, async ({ page }) => {
    await phone(page).fill(text)
    await expect(phone(page)).toHaveValue(text)
    await expect(error(page)).toHaveText(message)
    await generate(page)
    await expect(error(page)).toHaveText(message)
    await expect(link(page)).toBeHidden()
  })
}

test('picking a country clears an unknown country code', async ({ page }) => {
  await phone(page).fill('+49 1512 3456789')
  await country(page).click()
  await page.getByRole('option', { name: 'Portugal' }).click()
  await expect(phone(page)).toHaveValue('')
  await expect(error(page)).toBeHidden()
})

test('the clear button removes an unknown country code', async ({ page }) => {
  await phone(page).fill('+49 1512 3456789')
  await page.getByRole('button', { name: 'Limpar', exact: true }).first().click()
  await expect(phone(page)).toHaveValue('')
})
```

- [ ] **Step 3: Ver falhar**

Run: `npm run build && npm run test:e2e`
Expected: os dois testes `generates a link` passam; os de DDI falham.

- [ ] **Step 4: Implementar em `src/main.ts` e `index.html`**

- `onPhoneInput` chama `parsePhoneInput(input.value, dialSelecionado, COUNTRIES.map((c) => c.dial), this.rawPhone)`.
  - `national`: atualizar `countryIdx` e `rawPhone`; `pendingText = ''`; `error = ''`.
  - Demais: `rawPhone = ''`; `pendingText = text`; `error` conforme os textos das Global Constraints, ou `''` em `incomplete`. Não mexer no valor nem no cursor do campo.
- `formattedPhone()` retorna `pendingText` quando preenchido.
- `generate()` com `pendingText`: manter o erro existente ou usar o de número incompleto; `result = null`; sair.
- `selectCountry` e `clearInput` zeram `pendingText`.
- Botão limpar: `x-show="rawPhone.length > 0 || pendingText"`.

- [ ] **Step 5: Ver passar**

Run: `npm run lint && npm test && npm run build && npm run test:e2e`
Expected: tudo PASS.

- [ ] **Step 6: Commit**

```bash
git add playwright.config.ts e2e src/main.ts index.html package.json package-lock.json tsconfig.node.json .gitignore .github/workflows/ci.yml
git commit -m "feat: switch country from the typed or pasted country code"
```

---

### Task 3: Corrigir a interface

**Files:**
- Create: `e2e/interface.spec.ts`
- Modify: `index.html`, `src/main.ts` (`init`, `copyLink`, `shareLink`)

**Interfaces:**
- Consumes: configuração do Playwright da Tarefa 2.
- Produces: `copyLink(text: string, markCopied?: boolean): Promise<void>`, com `markCopied` `false` por padrão; `init()` roda uma única vez.

- [ ] **Step 1: Escrever os testes que falham em `e2e/interface.spec.ts`**

```ts
import { test, expect, type Page } from '@playwright/test'

const phone = (page: Page) => page.getByLabel('Número de telefone')

async function generate(page: Page): Promise<void> {
  await page.goto('/')
  await phone(page).fill('11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await expect(page.locator('.zz-result')).toBeVisible()
}

test('editing the message discards the old link', async ({ page }) => {
  await generate(page)
  await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
  await page.locator('.zz-textarea').fill('Oi')
  await expect(page.locator('.zz-result')).toBeHidden()
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await expect(page.locator('.zz-result-link')).toHaveText('https://wa.me/5511912345678?text=Oi')
  await page.getByRole('button', { name: 'Remover mensagem' }).click()
  await expect(page.locator('.zz-result')).toBeHidden()
})

test('Escape keeps the focus when nothing is open', async ({ page }) => {
  await generate(page)
  await phone(page).focus()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300) // o bug move o foco depois do evento
  await expect(phone(page)).toBeFocused()
})

test('Escape closes the QR modal and returns the focus', async ({ page }) => {
  await generate(page)
  await page.getByRole('button', { name: 'QR Code' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('#qr-trigger')).toBeFocused()
})

test('clicking anywhere else closes the country list', async ({ page }) => {
  await page.goto('/')
  await page.locator('.zz-country-btn').click()
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.getByRole('heading', { level: 1 }).click()
  await expect(page.getByRole('listbox')).toBeHidden()
})

test('copying from the history does not mark the result as copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await generate(page)
  await page.locator('.zz-history-item').getByRole('button', { name: 'Copiar' }).click()
  await expect(page.locator('.zz-toast')).toHaveText('Link copiado!')
  await expect(page.locator('.zz-btn-copy')).toHaveText('Copiar')
  await page.locator('.zz-btn-copy').click()
  await expect(page.locator('.zz-btn-copy')).toHaveText('Copiado!')
})

test.describe('before Alpine starts', () => {
  test.use({ javaScriptEnabled: false })

  test('initially hidden elements stay hidden', async ({ page }) => {
    await page.goto('/')
    for (const selector of [
      '.zz-modal-overlay',
      '.zz-dropdown',
      '.zz-clear-btn',
      '.zz-error',
      '.zz-textarea',
      '.zz-result',
      '.zz-toast',
      '.zz-history-clear',
      '.zz-history-list',
    ]) {
      await expect(page.locator(selector)).toBeHidden()
    }
  })
})
```

- [ ] **Step 2: Ver falhar**

Run: `npm run build && npx playwright test e2e/interface.spec.ts`
Expected: FAIL em mensagem, foco com nada aberto, clique fora, cópia pelo histórico e elementos ocultos. O de fechar o modal com Esc já pode passar.

- [ ] **Step 3: Implementar**

- Elemento raiz: remover `x-init="init()"` e `@click.outside`. Pôr `@click.outside="countryOpen = false"` em `.zz-country-wrap`.
- Modal: remover `@keydown.escape.window`; o botão fechar chama só `closeQr()`. O `keydown` registrado em `init()` continua sendo o único tratamento de Esc.
- `x-cloak` nos nove elementos do teste e no traço de "Remover mensagem" (`x-show="showMessage"` dentro do SVG).
- `init()`: `$watch('message', …)` define `result = null`.
- `copyLink` só altera `copied` com `markCopied`. O botão do resultado e a alternativa de `shareLink` passam `true`; o histórico não passa.

- [ ] **Step 4: Ver passar**

Run: `npm run lint && npm test && npm run build && npm run test:e2e`
Expected: tudo PASS.

Run: `grep -c 'x-init' index.html`
Expected: `0`

- [ ] **Step 5: Commit**

```bash
git add e2e/interface.spec.ts index.html src/main.ts
git commit -m "fix: correct stale link, focus, country list and initial flash"
```

---

### Task 4: Trocar o QRious pelo qrcode

**Files:**
- Create: `e2e/qr.spec.ts`
- Modify: `src/qr.ts`, `src/main.ts` (estado e `$watch('showQr')`), `index.html` (script do CDN e modal), `package.json`, `CHANGELOG.md`

**Interfaces:**
- Consumes: `init()` rodando uma única vez (Tarefa 3).
- Produces:

```ts
// Rejeita se a biblioteca não carregar ou o texto não couber num QR.
// Depois do import, não desenha se isCurrent() for false.
export async function renderQr(
  containerId: string,
  text: string,
  isCurrent: () => boolean,
): Promise<void>
```

Estado novo do componente: `qrReady: boolean` e `qrError: boolean`.

- [ ] **Step 1: Escrever os testes que falham em `e2e/qr.spec.ts`**

O chunk do `qrcode` é o único `.js` de `/assets/` pedido depois do carregamento da página, então as rotas são registradas após o `goto`.

```ts
import { test, expect, type Page } from '@playwright/test'

const ERROR = 'Não foi possível gerar o QR Code.'
const download = (page: Page) => page.getByRole('button', { name: 'Baixar PNG' })
const open = (page: Page) => page.getByRole('button', { name: 'QR Code' }).click()
const pixels = (page: Page) =>
  page.locator('#qr-container').evaluate((c) => (c as HTMLCanvasElement).toDataURL())

async function generate(page: Page, number = '11912345678'): Promise<void> {
  await page.getByLabel('Número de telefone').fill(number)
  await page.getByRole('button', { name: 'Gerar link' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('draws the QR code and downloads it', async ({ page }) => {
  await generate(page)
  const blank = await pixels(page)
  await open(page)
  await expect(download(page)).toBeEnabled()
  expect(await pixels(page)).not.toBe(blank)
  const event = page.waitForEvent('download')
  await download(page).click()
  expect((await event).suggestedFilename()).toBe('zzlink-qr.png')
})

test('warns when the library does not load', async ({ page }) => {
  await page.route('**/assets/*.js', (route) => route.abort())
  await generate(page)
  await open(page)
  await expect(page.getByRole('dialog')).toContainText(ERROR)
  await expect(download(page)).toBeDisabled()
})

test('warns when the link does not fit and recovers on the next link', async ({ page }) => {
  await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
  await page.locator('.zz-textarea').fill('a'.repeat(3000))
  await generate(page)
  await open(page)
  await expect(page.getByText(ERROR)).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Remover mensagem' }).click()
  await generate(page)
  await open(page)
  await expect(download(page)).toBeEnabled()
  await expect(page.getByText(ERROR)).toBeHidden()
})

test('closing while loading never shows the previous QR code', async ({ page }) => {
  let release = (): void => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/assets/*.js', async (route) => {
    await gate
    await route.continue()
  })
  await generate(page, '11912345678')
  const blank = await pixels(page)
  await open(page)
  await expect(download(page)).toBeDisabled()
  await page.keyboard.press('Escape')
  const loaded = page.waitForResponse('**/assets/*.js')
  release()
  await (await loaded).finished()
  await page.waitForTimeout(300)
  expect(await pixels(page)).toBe(blank)

  await generate(page, '21987654321')
  await open(page)
  await expect(download(page)).toBeEnabled()
  expect(await pixels(page)).not.toBe(blank)
})
```

- [ ] **Step 2: Ver falhar**

Run: `npm run build && npx playwright test e2e/qr.spec.ts`
Expected: FAIL nos avisos e em "Baixar PNG" desabilitado.

- [ ] **Step 3: Implementar**

- `src/qr.ts`: `await import('qrcode')` dentro de `renderQr`, depois `toCanvas` com as opções das Global Constraints. Remover `declare const QRious`. `clearQr` e `downloadQr` ficam como estão.
- `src/main.ts`, no `$watch('showQr')`: um contador local por abertura alimenta `isCurrent`. Abrir e fechar zeram `qrReady` e `qrError` e incrementam o contador; fechar também chama `clearQr`. Só a abertura atual define `qrReady = true` ou `qrError = true`.
- Modal em `index.html`: `.zz-qr-frame` com `x-show="!qrError"`; um `<p class="zz-qr-error" role="alert" x-show="qrError">` com o texto de erro (classe própria, porque os testes localizam `.zz-error` como elemento único); "Baixar PNG" com `:disabled="!qrReady"`.
- Remover o `<script>` do QRious e rodar `npm uninstall @types/qrcodejs`.
- `src/style.css`: `.zz-btn-primary:disabled { opacity: .55; cursor: not-allowed; }` e `.zz-qr-error` com a cor, o tamanho e o peso de `.zz-error`, centralizado.

- [ ] **Step 4: Ver passar**

Run: `npm run lint && npm test && npm run build && npm run test:e2e`
Expected: tudo PASS, e o build lista um chunk JS separado para o `qrcode`.

Run: `grep -rniE 'qrious|cdnjs' src index.html package.json`
Expected: nenhuma saída.

- [ ] **Step 5: Atualizar o `CHANGELOG.md`, em `[Não lançado]`**

Em "Corrigido": país trocado pelo DDI digitado ou colado, com erro para DDI fora da lista; zero antes do DDD descartado; link antigo ao editar a mensagem; foco com Esc; lista de países ao clicar fora; elementos piscando ao carregar; "Copiado!" indevido ao copiar do histórico; aviso quando o QR falha.
Em "Alterado": QRious (CDN) trocado por `qrcode` (npm), carregado sob demanda; testes de navegador com Playwright no CI.

- [ ] **Step 6: Commit**

```bash
git add e2e/qr.spec.ts src/qr.ts src/main.ts src/style.css index.html package.json package-lock.json CHANGELOG.md
git commit -m "feat: generate QR codes with the qrcode package on demand"
```

- [ ] **Step 7: Verificação manual (pessoa)**

Rodar `npm run preview`, gerar um link com mensagem, abrir o QR e ler com a câmera de um celular. Expected: o WhatsApp abre no número certo, com a mensagem.
