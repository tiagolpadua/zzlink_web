# Web Analytics do Cloudflare — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development ou superpowers:executing-plans para executar este plano tarefa por tarefa. Os passos usam caixas (`- [ ]`) para acompanhamento.

**Objetivo:** permitir que o Cloudflare Pages meça as visitas do site, sem script nem token no repositório.

**Arquitetura:** o Cloudflare insere o script ao publicar. O repositório só libera os dois domínios dele na Content-Security-Policy de `public/_headers`, que o `vite preview` e os testes de navegador também usam.

**Tecnologias:** Cloudflare Pages, Vite e Playwright.

**Design:** `docs/superpowers/specs/archived/2027-01-01-web-analytics-design.md`

## Restrições globais

- `script-src` aceita só `'self'` e `https://static.cloudflareinsights.com`; `connect-src`, só `'self'` e `https://cloudflareinsights.com`. Liberar o domínio, sem caminho: um caminho exato bloquearia versões do script em outros endereços.
- Sem `unsafe-inline` e `unsafe-eval`.
- Nenhum script, token ou dependência nova no repositório.
- O teste "requests nothing from other sites" não muda.
- Seguir "Worktrees and integration" do `AGENTS.md`: worktree a partir de `dev`, `npm ci`, sem push.

## Foco da revisão

- Script e envio bloqueados pela política: a medição falharia em silêncio. Coberto por "lets the Cloudflare beacon load and report".
- Domínio liberado a mais em qualquer diretiva. Coberto por "allows only the Cloudflare analytics domains".

---

### Tarefa 1: Liberar a medição na política

**Arquivos:**
- Modificar: `public/_headers`, `README.md`, `AGENTS.md`, `CHANGELOG.md`
- Testar: `e2e/security.spec.ts`

- [x] **Passo 1: Escrever os testes que falham** em `e2e/security.spec.ts`, depois de "serves the published security policy":

```ts
test('allows only the Cloudflare analytics domains', async ({ page }) => {
  const response = await page.goto('/')
  const policy = response?.headers()['content-security-policy'] ?? ''
  const external = policy.split(';').flatMap((directive) => {
    const [name, ...sources] = directive.trim().split(/\s+/)
    return sources.filter((s) => !s.startsWith("'")).map((s) => `${name} ${s}`)
  })
  expect(external).toEqual([
    'script-src https://static.cloudflareinsights.com',
    'connect-src https://cloudflareinsights.com',
  ])
})

// Cloudflare adds the real script when it publishes: here a fake one takes its place
test('lets the Cloudflare beacon load and report', async ({ page }) => {
  const script = 'https://static.cloudflareinsights.com/beacon.min.js'
  const report = 'https://cloudflareinsights.com/cdn-cgi/rum'
  await page.route(script, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `void fetch('${report}', { method: 'POST', mode: 'no-cors' })`,
    }),
  )
  await page.route(report, (route) => route.fulfill({ status: 204 }))
  await page.goto('/')
  const reported = page.waitForRequest(report)
  await page.addScriptTag({ url: script })
  expect((await reported).method()).toBe('POST')
})
```

- [x] **Passo 2: Ver os testes falharem**

Rodar: `npm run build && npx playwright test e2e/security.spec.ts`
Esperado: os dois testes novos falham (lista vazia e script bloqueado); os outros passam.

- [x] **Passo 3: Alterar `public/_headers`:** acrescentar `https://static.cloudflareinsights.com` a `script-src` e `https://cloudflareinsights.com` a `connect-src`, depois de `'self'`. Não mudar mais nada na linha.

- [x] **Passo 4: Ver os testes passarem**

Rodar: `npm run build && npx playwright test e2e/security.spec.ts`
Esperado: todos passam.

- [x] **Passo 5: Atualizar os textos**

`README.md`, seção Stack, o trecho "o site não carrega nada de outros domínios" passa a: "o site não carrega nada de outros domínios, exceto o script de medição que o Cloudflare insere ao publicar".

`README.md`, seção Segurança, "que só aceita arquivos do próprio site" passa a "que só aceita arquivos do próprio site e a medição do Cloudflare". O parágrafo sobre o Web Analytics é substituído por:

```markdown
### Medição de visitas

O **Web Analytics** do Cloudflare mostra visitas, origem, páginas, países, navegadores e desempenho. Ele não registra query strings nem ações como copiar um link, e o endereço da página nunca contém o telefone ou a mensagem.

O script não está no repositório: o Cloudflare o insere ao publicar. Para ligar, acesse **Workers & Pages** → `zapzaplink` → **Metrics** → **Web Analytics** → **Enable** e publique de novo. A política de segurança já libera `https://static.cloudflareinsights.com` (script) e `https://cloudflareinsights.com` (envio).
```

`AGENTS.md`, seção Security policy: "It only allows files from the site: no inline scripts or `style=""`, no `data:` URLs, no other domains." passa a "It only allows files from the site and the two domains of Cloudflare Web Analytics, whose script Cloudflare adds when it publishes: no inline scripts or `style=""`, no `data:` URLs, no other domains."

`CHANGELOG.md`, antes de `## [1.3.0]`, no formato das outras versões:

```markdown
## [Não lançado]

### Adicionado

- Medição de visitas pelo Web Analytics do Cloudflare, sem enviar o telefone nem a mensagem.

---
```

- [x] **Passo 6: Verificar tudo**

Rodar: `npm run verify`
Esperado: termina sem erro.

- [x] **Passo 7: Commit**

```bash
git add public/_headers e2e/security.spec.ts README.md AGENTS.md CHANGELOG.md
git commit -m "feat: allow Cloudflare Web Analytics"
```

Depois, integrar em `dev` como o `AGENTS.md` descreve, sem o passo de arquivar: o plano e o design só vão para `archived/` ao fim da Tarefa 2.

### Tarefa 2: Ligar e conferir no site publicado

Depende do dono do site: ligar no painel e pedir a publicação. Não fazer push nem mudar o painel sem esse pedido.

- [x] **Passo 1:** o dono liga o Web Analytics no painel (caminho no README) e autoriza o push de `dev`.
- [x] **Passo 2:** abrir https://dev.zapzaplink.pages.dev e anotar se o script foi inserido. Resultado: foi inserido e carrega, sem cookies, mas o Cloudflare responde 404 ao envio. Com o endereço de produção, o mesmo envio recebe 204. Só a produção é medida.
- [x] **Passo 3:** publicar em produção por "Integration with `main`" do `AGENTS.md`, quando o dono pedir.
- [x] **Passo 4:** em https://zapzaplink.pages.dev, confirmar no navegador: o script carrega, o envio a `/cdn-cgi/rum` recebe resposta 2xx, o console não mostra bloqueios, `document.cookie` está vazio e o painel registra a visita. Resultado: envios com resposta 204, sem cookies nem bloqueios, e o painel mostra as visitas enviadas nos testes.
- [x] **Passo 5:** se o envio for para o próprio site, e não para `cloudflareinsights.com`, retirar esse domínio de `connect-src`, dos dois testes e do README, e rodar `npm run verify`. Não se aplica: o envio vai para `cloudflareinsights.com`.
- [x] **Passo 6:** se `dev` também for medido, acrescentar ao README que a produção deve ser vista filtrando pelo endereço no painel. Não se aplica: `dev` não é medido.
- [x] **Passo 7:** mover o plano e o design para `archived/` com `git mv` e fazer commit.
