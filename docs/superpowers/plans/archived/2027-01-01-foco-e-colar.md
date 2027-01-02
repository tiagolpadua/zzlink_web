# Foco inicial e botão de colar — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [x]`) para acompanhamento.

**Objetivo:** chegar ao link com menos toques: cursor já no campo no computador e um botão que cola o número.

**Arquitetura:** tudo fica no componente de `src/zzlink.ts` e na marcação de `index.html`. O texto colado passa por `readPhone`, que já trata país e erros. `src/phone.ts` não muda.

**Tecnologias:** Alpine.js (CSP), Clipboard API, Vitest e Playwright.

**Design:** `docs/superpowers/specs/archived/2027-01-01-foco-e-colar-design.md`

## Restrições globais

- Textos exatos: nome do botão "Colar número"; avisos "Não foi possível colar. Cole direto no campo." e "Nenhum número para colar.", ambos do tipo `error`.
- Foco inicial só com `matchMedia('(hover: hover) and (pointer: fine)')`. Sem o atributo `autofocus`.
- Colar só preenche: não gera o link nem mexe nos recentes.
- A área de transferência só é lida depois de um toque no botão.
- Nenhuma dependência nova. `public/_headers` não muda.
- Seguir "Worktrees and integration" do `AGENTS.md`: worktree a partir de `dev`, `npm ci`, sem push.

## Foco da revisão

- A pessoa já focou outro controle quando o script termina de carregar: o foco fica onde está (tarefa 1).
- Dois toques seguidos em "colar" enquanto o navegador pede permissão: o número entra uma vez só (tarefa 2).
- Dígitos de largura total (`１１９…`), que `parsePhoneInput` aceita: não podem cair em "Nenhum número para colar." (tarefa 2).
- Mensagem já escrita antes de colar: continua lá (tarefa 2).
- `navigator.clipboard` inexistente, como em HTTP sem TLS: a página inicia e o botão não aparece (tarefa 2).

---

### Task 1: Foco ao carregar

**Arquivos:**
- Modificar: `src/zzlink.ts` (`init`), `README.md`, `CHANGELOG.md`
- Testar: `src/zzlink.test.ts`, `e2e/interface.spec.ts`

**Interfaces:**
- Produz, em `src/zzlink.test.ts`: `hasMouse: boolean` (padrão `false`) e `activeElement: unknown` (padrão `null`) em `FakePage`. O `window` simulado ganha `matchMedia: () => ({ matches: page.hasMouse })`; o `document`, `body: null` e um getter `activeElement`.

- [x] **Passo 1: Escrever os testes unitários que falham**, com os campos acima:

```ts
describe('the focus at the start', () => {
  it('goes to the phone when there is a mouse', () => {
    page.hasMouse = true
    start()
    expect(page.phone.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('stays away on touch screens, where the keyboard would cover the page', () => {
    start()
    expect(page.phone.focus).not.toHaveBeenCalled()
  })

  it('stays where the user has already put it', () => {
    page.hasMouse = true
    page.activeElement = page.trigger
    start()
    expect(page.phone.focus).not.toHaveBeenCalled()
  })
})
```

- [x] **Passo 2: Escrever os testes de navegador que falham** em `e2e/interface.spec.ts`:

```ts
test('the phone has the focus at the start', async ({ page }) => {
  await page.goto('/')
  await expect(phone(page)).toBeFocused()
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true })

  test('nothing has the focus at the start', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.zz-version')).toHaveText(/^v\d/) // Alpine has started
    await expect(phone(page)).not.toBeFocused()
  })
})
```

- [x] **Passo 3: Ver falhar.** `npx vitest run src/zzlink.test.ts` e `npm run build && npx playwright test e2e/interface.spec.ts`. Esperado: falham só os dois testes que pedem o foco no telefone.

- [x] **Passo 4: Implementar** no fim de `init()`: focar `#phone` com `{ preventScroll: true }` se a consulta de mídia for verdadeira e `document.activeElement` for `document.body` ou `null`.

- [x] **Passo 5: Documentar.** `CHANGELOG.md`, em `## [Não lançado]` / `### Adicionado` (criar acima da 1.4.1): "No computador, o cursor já começa no campo do telefone." `README.md`, em Funcionalidades: "Cursor já no campo do telefone ao abrir no computador".

- [x] **Passo 6: Ver passar.** Os comandos do passo 3, sem falhas.

- [x] **Passo 7: Commit:** `feat: focus the phone field when the page opens on a computer`

### Task 2: Botão de colar

**Arquivos:**
- Modificar: `src/zzlink.ts`, `index.html`, `src/style.css`, `README.md`, `CHANGELOG.md`
- Testar: `src/zzlink.test.ts`, `e2e/phone.spec.ts`, `e2e/interface.spec.ts`, `e2e/small-screen.spec.ts`

**Interfaces:**
- Consome: `readPhone(text: string): void`, `toastCtrl.show(message, type)` e os campos de `FakePage` da tarefa 1.
- Produz, em `ZZLinkState`: `canPaste: boolean` (falso até `init()` confirmar que `navigator.clipboard.readText` existe) e `pastePhone(): Promise<void>`. Em `index.html`: `.zz-paste-btn` e `id="generate"` no botão "Gerar link".
- Produz, em `src/zzlink.test.ts`: `readText: ReturnType<typeof vi.fn>` e `generate: FakeButton` (seletor `#generate`) em `FakePage`. O `navigator` simulado passa a ter `readText`.

- [x] **Passo 1: Escrever os testes unitários que falham:**

```ts
describe('the paste button', () => {
  const copied = (text: string): void => {
    page.readText.mockResolvedValue(text)
  }

  it('fills in the number and leaves the link to the user', async () => {
    copied('(11) 91234-5678')
    const app = start()
    app.message = 'Oi'
    await app.pastePhone()
    expect(app).toMatchObject({ rawPhone: '11912345678', message: 'Oi', result: null, history: [] })
    expect(page.generate.focus).toHaveBeenCalledOnce()
    expect(page.phone.focus).not.toHaveBeenCalled()
  })

  it('switches country when the number brings its code', async () => {
    copied('+351 912345678')
    const app = start()
    await app.pastePhone()
    expect(app.selectedCountry().code).toBe('PT')
    expect(app.rawPhone).toBe('912345678')
  })

  it('reads full-width digits', async () => {
    copied('１１９１２３４５６７８')
    const app = start()
    await app.pastePhone()
    expect(app.rawPhone).toBe('11912345678')
  })

  it('keeps and explains a number it cannot use', async () => {
    copied('+999 123')
    const app = start()
    await app.pastePhone()
    expect(app).toMatchObject({
      pendingText: '+999 123',
      error: 'Código de país não disponível.',
    })
  })

  it.each(['', 'Oi, tudo bem?'])('warns when there is no number in "%s"', async (text) => {
    copied(text)
    const app = start()
    await app.pastePhone()
    expect(app).toMatchObject({
      rawPhone: '',
      pendingText: '',
      toast: 'Nenhum número para colar.',
      toastType: 'error',
    })
    expect(page.generate.focus).not.toHaveBeenCalled()
  })

  it('warns when the browser refuses', async () => {
    page.readText.mockRejectedValue(new Error('denied'))
    const app = start()
    await app.pastePhone()
    expect(app).toMatchObject({
      toast: 'Não foi possível colar. Cole direto no campo.',
      toastType: 'error',
    })
  })

  it('keeps what was typed while the browser was asking', async () => {
    copied('21987654321')
    const app = start()
    const pasting = app.pastePhone()
    type(app, '11')
    await pasting
    expect(app.rawPhone).toBe('11')
    expect(page.generate.focus).not.toHaveBeenCalled()
  })

  it('pastes once when pressed twice', async () => {
    copied('11912345678')
    const app = start()
    await Promise.all([app.pastePhone(), app.pastePhone()])
    expect(app.rawPhone).toBe('11912345678')
    expect(page.generate.focus).toHaveBeenCalledOnce()
  })

  it.each([
    ['cannot read', { clipboard: { writeText: vi.fn() } }],
    ['is missing', {}],
  ])('is not offered when the clipboard %s', (_, navigator) => {
    expect(start().canPaste).toBe(true)
    vi.stubGlobal('navigator', navigator)
    expect(start().canPaste).toBe(false)
  })
})
```

- [x] **Passo 2: Escrever os testes de navegador que falham.** Em `e2e/phone.spec.ts`:

```ts
test('the paste button fills in the number and gives way to the clear button', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const pasteButton = page.getByRole('button', { name: 'Colar número' })
  const clearButton = page.locator('.zz-clear-btn')
  // The clipboard is shared with the tests that run at the same time: try again if one wrote to it
  await expect(async () => {
    await page.reload()
    await expect(clearButton).toBeHidden()
    await page.evaluate(() => navigator.clipboard.writeText('+351 912 345 678'))
    await pasteButton.click()
    await expect(phone(page)).toHaveValue('912 345 678', { timeout: 1000 })
  }).toPass()
  await expect(country(page)).toContainText('+351')
  await expect(link(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Gerar link' })).toBeFocused()
  await expect(pasteButton).toBeHidden()
  await clearButton.click()
  await expect(pasteButton).toBeVisible()
  await expect(clearButton).toBeHidden()
})
```

Em `e2e/interface.spec.ts`, incluir `'.zz-paste-btn'` na lista de "initially hidden elements stay hidden". Em `e2e/small-screen.spec.ts`, dentro do laço de 320 e 360px:

```ts
test(`the paste button is easy to touch and clear of the example at ${String(width)}px`, async ({
  page,
}) => {
  await page.setViewportSize({ width, height: 640 })
  await page.goto('/')
  const pasteButton = page.getByRole('button', { name: 'Colar número' })
  await expect(pasteButton).toBeVisible()
  const reached = await pasteButton.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    return [[-21, 0], [21, 0], [0, -21], [0, 21]].map(
      ([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.closest('button') === element,
    )
  })
  expect(reached).toEqual([true, true, true, true])
  const hidden = await page.getByLabel('Número de telefone').evaluate((element) => {
    const input = element as HTMLInputElement
    input.value = input.placeholder
    return input.scrollWidth - input.clientWidth
  })
  expect(hidden).toBe(0)
})
```

- [x] **Passo 3: Ver falhar.** `npx vitest run src/zzlink.test.ts` e `npm run build && npx playwright test e2e/phone.spec.ts e2e/small-screen.spec.ts`. Esperado: falham só os testes novos.

- [x] **Passo 4: Implementar `pastePhone(): Promise<void>` e `canPaste`** em `src/zzlink.ts`. Ordem depois de ler: se o campo já tem algo (`rawPhone` ou `pendingText`), parar; se o texto, normalizado com NFKC, não tem dígito, avisar; senão `readPhone(text)` e, em `$nextTick`, focar `#generate`.

- [x] **Passo 5: Marcação e estilo.** Em `index.html`, `<button type="button" class="zz-paste-btn" aria-label="Colar número" @click="pastePhone()">` antes do botão de limpar, com `x-cloak` e `x-show="canPaste && !rawPhone && !pendingText"`, e um ícone de prancheta de 16px com `aria-hidden="true"` e `stroke="currentColor"`. Em `src/style.css`, mesma posição e tamanho de `.zz-clear-btn` (regras compartilhadas, inclusive em 400px), fundo `#eaf7ef`, cor `#0b6b4a` e um `::before` com `inset: -8px`, que leva a área de toque a 44px.

- [x] **Passo 6: Documentar.** `CHANGELOG.md`, em "Adicionado": "Botão para colar o número, dentro do campo vazio." `README.md`, em Funcionalidades: "Botão para colar o número com um toque".

- [x] **Passo 7: Ver passar.** Os comandos do passo 3 e depois `npm run verify`, sem falhas.

- [x] **Passo 8: Olhar a tela** em 320px, 360px e no computador, com o campo vazio e preenchido: o ícone fica alinhado, e a troca com o X não mexe no layout.

- [x] **Passo 9: Commit:** `feat: add a button that pastes the number`

### Task 3: Conferir em celulares

- [x] **Passo 1:** integrar em `dev` conforme o `AGENTS.md`. O plano e o design ficam onde estão até o passo 4.
- [x] **Passo 2:** pedir ao dono autorização para o push de `dev`, que atualiza https://dev.zapzaplink.pages.dev.
- [x] **Passo 3:** o dono confere em um iPhone e em um Android: o teclado não abre ao carregar nem depois de colar; o número entra; negar a permissão mostra o aviso.
- [x] **Passo 4:** arquivar o plano e o design com `git mv` e fazer o commit: `docs: archive the plan for the paste button`
