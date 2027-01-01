# Recarregar um link recente: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clicar em um link recente o traz de volta ao card principal, pronto para abrir, compartilhar ou ver o QR Code.

**Architecture:** `phone.ts` ganha o inverso de `toWaUrl`. O componente lê número e mensagem do link salvo, preenche os campos e gera o resultado pelo mesmo caminho de `generate()`, sem mexer no histórico. O item da lista vira um botão e o "Copiar" da lista sai.

**Tech Stack:** TypeScript, Alpine.js (CSP), Vitest, Playwright. Nenhuma dependência nova.

**Spec:** [2027-01-01-recarregar-link-recente-design.md](../../specs/archived/2027-01-01-recarregar-link-recente-design.md)

## Global Constraints

- Chave `zzlink_history` e formato `{ id, link, display, ts }` iguais. Recarregar não muda a ordem, o horário nem o que está salvo.
- Lógica em `zzlink.ts`; no HTML, só expressões que o Alpine CSP aceita.
- Contraste mínimo de 4,5:1, tudo utilizável por teclado e a 320px.
- Comentários no código em inglês, textos da interface em português. Commits em inglês, Conventional Commits.
- Trabalhar em worktree própria a partir de `dev`, com `npm ci`, como manda o `AGENTS.md`. Nunca usar `--no-verify`.

## Review Focus

1. Mensagem com `&`, `+`, emoji e quebra de linha: volta idêntica. (Tarefa 1)
2. Recarregar por cima de outro número e de outra mensagem: nada do anterior sobra. (Tarefa 1)
3. Editar a mensagem depois de recarregar: o link antigo some. (Tarefas 1 e 2)
4. Item salvo com link estragado (`%` solto, sem número): mostra o erro, sem quebrar a página. (Tarefa 1)
5. Lista cheia no celular, item do fim: o resultado aparece na tela, sem ficar sob o cabeçalho fixo. (Tarefa 2)

---

### Task 1: Ler o link salvo e recarregá-lo no componente

**Files:**
- Modify: `src/phone.ts`, `src/zzlink.ts`
- Test: `src/phone.test.ts`, `src/zzlink.test.ts`

**Interfaces:**
- Produces: `parseWaUrl(link: string): { number: string; message: string }` em `phone.ts`; método `reopenLink(link: string): void` no componente, declarado em `ZZLinkState`. O foco vai para o elemento `#result` ou `#phone`.

- [x] **Step 1: Testes de `parseWaUrl`**

```ts
describe('parseWaUrl', () => {
  it.each(['', 'Olá! Tudo bem?', 'a&b=c+d 100% 😀\nfim', '?text=x'])('reads back %j', (message) => {
    expect(parseWaUrl(toWaUrl('5511912345678', message))).toEqual({
      number: '5511912345678',
      message,
    })
  })

  it.each(['', 'abc', 'https://wa.me/', 'https://wa.me/5511912345678?text=%'])(
    'does not break with %j',
    (link) => {
      expect(parseWaUrl(link).message).toBe('')
    },
  )
})
```

- [x] **Step 2: Testes de `reopenLink`**

Em `zzlink.test.ts`, o `document.querySelector` simulado passa a responder a `#result` e `#phone` com objetos `{ focus, scrollIntoView }` novos a cada teste (`page.result`, `page.phone`). Casos, em `describe('reopening a recent link')`:

```ts
const PT = 'https://wa.me/351912345678?text=Oi'

it('fills the card as if it had been typed', async () => {
  const app = start()
  type(app, '11912345678')
  app.message = 'Outra'
  app.reopenLink(PT)
  page.watchers.get('message')?.(app.message) // Alpine calls it after the method
  expect(app.selectedCountry().code).toBe('PT')
  expect(app).toMatchObject({
    rawPhone: '912345678', pendingText: '', message: 'Oi', showMessage: true, error: '',
    copied: false, result: { link: PT, display: '+351 912 345 678' },
  })
  await settle()
  expect(page.result.focus).toHaveBeenCalledOnce()
  expect(page.result.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
})

it('closes the message field when the link has none', () => {
  const app = start()
  app.toggleMessage()
  app.message = 'Oi'
  app.reopenLink('https://wa.me/5511912345678')
  page.watchers.get('message')?.(app.message)
  expect(app).toMatchObject({ message: '', showMessage: false })
  expect(app.result?.link).toBe('https://wa.me/5511912345678')
})

it('leaves the history as it was', () => {
  const app = withLink()
  type(app, '21912345678')
  app.generate()
  const before = structuredClone(app.history)
  vi.advanceTimersByTime(60_000)
  app.reopenLink(before[1].link)
  expect(app.history).toEqual(before)
  expect(JSON.parse(page.store.get(KEY) ?? '')).toEqual(before)
})

it.each([
  ['https://wa.me/55912345678', INCOMPLETE],
  ['https://wa.me/999123', 'Código de país não disponível.'],
  ['https://wa.me/', INCOMPLETE],
])('explains what is wrong with %s', async (link, error) => {
  const app = withLink()
  app.reopenLink(link)
  expect(app).toMatchObject({ result: null, error })
  await settle()
  expect(page.phone.focus).toHaveBeenCalledOnce()
  expect(page.result.focus).not.toHaveBeenCalled()
})
```

O teste existente "drops the link when the message changes" passa a definir `app.message = 'Oi'` antes de chamar o watcher.

- [x] **Step 3: Ver falhar**

Run: `npx vitest run src/phone.test.ts src/zzlink.test.ts`
Expected: FAIL, `parseWaUrl` e `reopenLink` não existem.

- [x] **Step 4: Implementar**

  - `parseWaUrl`, ao lado de `toWaUrl`: separa na primeira ocorrência de `?text=`, aplica `sanitize` ao endereço e `decodeURIComponent` ao texto. Texto que não decodifica vira `''`.
  - Extrair de `generate()` a validação e a montagem do resultado para `buildResult(): boolean` (em `ZZLinkState`), que define `result`, `error` e `copied`. `generate()` o chama e, se der `true`, atualiza o histórico como hoje.
  - `reopenLink(link)`: define `message` e `showMessage`, chama `readPhone` com `+` e o número, depois `buildResult()`. O link é sempre montado de novo, nunca copiado do item.
  - Foco: depois de `$nextTick` e `setTimeout` (o Alpine mostra o elemento em um timer, como em `toggleCountry`), chama `scrollIntoView({ block: 'nearest' })` e `focus({ preventScroll: true })` em `#result`, ou em `#phone` quando há erro.
  - O `$watch` de `message` só apaga o resultado se `toWaUrl` com o país, o número e a mensagem atuais for diferente de `result.link`. Assim ele não desfaz o recarregamento, que muda a mensagem antes de o watcher rodar.

- [x] **Step 5: Ver passar**

Run: `npx vitest run src/phone.test.ts src/zzlink.test.ts && npm run lint`
Expected: PASS, sem avisos.

- [x] **Step 6: Commit** — `feat: reload a saved link into the component`

---

### Task 2: Item clicável na lista, sem "Copiar"

**Files:**
- Modify: `index.html` (caixa de resultado e item do histórico), `src/style.css`, `src/zzlink.ts`, `CHANGELOG.md`, `docs/design_handoff_zzlink/README.md` (linha dos botões do item)
- Test: `e2e/interface.spec.ts`, `e2e/accessibility.spec.ts`, `e2e/small-screen.spec.ts`, `src/zzlink.test.ts`

**Interfaces:**
- Consumes: `reopenLink(link: string): void` da Tarefa 1, que foca `#result` ou `#phone`.
- Produces: `copyLink(text: string): Promise<void>`, sem o segundo parâmetro.

- [x] **Step 1: Testes de navegador**

Em `interface.spec.ts`, no lugar de "copying from the history does not mark the result as copied":

```ts
test('a recent link goes back to the card', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Adicionar mensagem' }).click()
  await page.locator('.zz-textarea').fill('Oi & tchau')
  await phone(page).fill('+351 912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()
  await page.getByRole('button', { name: 'Limpar', exact: true }).first().click()
  await phone(page).fill('+55 11912345678')
  await page.getByRole('button', { name: 'Gerar link' }).click()

  await page.getByRole('button', { name: 'Recarregar link de +351 912 345 678' }).press('Enter')
  const link = 'https://wa.me/351912345678?text=Oi%20%26%20tchau'
  await expect(page.locator('.zz-result-link')).toHaveText(link)
  await expect(page.locator('#result')).toBeFocused()
  await expect(phone(page)).toHaveValue('912 345 678')
  await expect(page.locator('.zz-textarea')).toHaveValue('Oi & tchau')
  await expect(page.locator('.zz-history-display')).toHaveText([
    '+55 (11) 91234-5678',
    '+351 912 345 678',
  ])

  await page.getByRole('button', { name: 'QR Code' }).click()
  await expect(page.getByRole('button', { name: 'Baixar PNG' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await page.locator('.zz-textarea').fill('Outra')
  await expect(page.locator('.zz-result')).toBeHidden()
})
```

Em `accessibility.spec.ts`, "history buttons name their number" procura `Recarregar link de +55 (11) 91234-5678` no lugar de `Copiar link de …` e confere que o item tem 2 botões.

Em `small-screen.spec.ts`, com os 20 itens salvos do teste existente (extrair o `addInitScript` para uma função):

```ts
test('reloading the last recent link shows the result', async ({ page }) => {
  await fillHistory(page)
  await page.goto('/')
  await page.getByRole('button', { name: /^Recarregar/ }).last().click()
  await expect(page.locator('#result')).toBeFocused()
  const header = await page.locator('.zz-header').boundingBox()
  const result = await page.locator('#result').boundingBox()
  // The header is sticky and would cover the result
  expect(result?.y).toBeGreaterThanOrEqual(header?.height ?? Infinity)
  await expect(page.locator('.zz-result-header')).toBeInViewport({ ratio: 1 })
  expect(await overflows(page)).toEqual([])
})
```

- [x] **Step 2: Ver falhar**

Run: `npm run build && npx playwright test e2e/interface.spec.ts e2e/accessibility.spec.ts e2e/small-screen.spec.ts`
Expected: FAIL só nos testes acima, por falta do botão "Recarregar".

- [x] **Step 3: HTML**

  - `.zz-result` ganha `id="result"`, `tabindex="-1"`, `role="group"` e `aria-labelledby="result-label"`; o `id="result-label"` fica em `.zz-result-label`.
  - Ícone e `.zz-history-meta` passam para dentro de `<button type="button" class="zz-history-open" @click="reopenLink(h.link)" :aria-label="'Recarregar link de ' + h.display">`. Os `div` de dentro viram `span`, pois um botão não aceita `div`. A lixeira fica fora dele.
  - Remover o botão "Copiar" do item.

O nome não pode ser "Reabrir": ele casaria com o seletor `Abrir` de `security.spec.ts`.

- [x] **Step 4: CSS**

  - `.zz-history-open`: ocupa o espaço livre (`flex: 1; min-width: 0`), sem fundo nem borda, texto à esquerda, `cursor: pointer`, com o mesmo `gap` de 11px. O padding de 11px passa do item para ele, e o item fica com `padding-right: 11px`, para a área de toque ir até a borda.
  - `:focus-visible` igual ao de `.zz-dropdown-item` (`2px solid #0e875c`, `outline-offset: -2px`), porque a lista corta contornos externos.
  - `.zz-history-display` e `.zz-history-sub` com `display: block`.
  - `scroll-margin-top: 80px` em `.zz-result` e `.zz-phone-input`: o cabeçalho fixo tem 64px e cobriria o que foi rolado até o topo.

- [x] **Step 5: Simplificar `copyLink`**

Só o card copia agora: remover `shouldMarkCopied` e sempre marcar `copied`. Ajustar as chamadas no HTML, em `shareLink` e nos testes, e excluir o teste unitário "does not mark the main button when copying from the history".

- [x] **Step 6: Documentação**

`CHANGELOG.md`, em uma seção `## [Não lançado]` no topo: em "Adicionado", "Clicar em um link recente o traz de volta ao card, com número e mensagem, pronto para abrir, compartilhar ou ver o QR Code."; em "Removido", "Botão de copiar na lista de links recentes: a cópia é feita pelo card." No handoff, o item passa a ter "Clique recarrega o link no card. Botão excluir (30px, fundo `#F0F2EF`)."

- [x] **Step 7: Verificar tudo**

Run: `npm run verify`
Expected: saída 0, cobertura de pelo menos 75% das linhas.

- [x] **Step 8: Commit** — `feat: reload a recent link by clicking it`

Depois, arquivar plano e spec e integrar em `dev`, conforme "Worktrees and integration" no `AGENTS.md`. Sem push e sem pull request.
