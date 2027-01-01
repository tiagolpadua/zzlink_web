# Revisão do zzlink_web: pendências

Revisão original em 2027-01-01, sobre o commit `dce68fb` (v1.0.7). Atualizada no mesmo dia, sobre `ce769e9`: só estão aqui os itens ainda pendentes. O que já foi corrigido está em "Não lançado" no [CHANGELOG.md](CHANGELOG.md).

| Verificação | Resultado |
|---|---|
| Lint, build | ✅ Passam |
| Testes | ✅ 66 unitários e 32 de navegador passam |
| `format:check` | ❌ Falha em `src/style.css` (não roda no CI) |
| `npm audit` | ⚠️ 3 moderadas, todas do Vitest (só desenvolvimento) |

## Entrega 2: CI, configuração e documentação

### Bibliotecas

- **Usar `@types/alpinejs`** no lugar do `alpine.d.ts` manual.
- **Atualizar já** Vitest 4.1.12 (conferir o audit depois) e Alpine 3.17. TypeScript 7, Vitest 5 e unicorn 81 podem esperar, um por vez.
- **Considerar remover `eslint-plugin-prettier`**: o Prettier já roda no lint-staged.

### Configuração

- **`package.json`:** faltam `"type": "module"` (o Vite já avisa), `"private": true` e `engines`.
- **CI:** incluir `format:check` e `permissions: contents: read`.
- **Lint:** estender aos arquivos de configuração e a `e2e/`, que hoje somam 16 erros.
- **`design_handoff_zzlink/`:** mover para `docs/`.

### Documentação desatualizada

- `README.md` e `CLAUDE.md` dizem que o Alpine e o QRCode.js vêm de CDN e que não há dependências de runtime. Os dois pacotes em uso, `alpinejs` e `qrcode`, vêm do npm.
- O README promete geração automática ao digitar, mas é preciso clicar em "Gerar link".
- O `CLAUDE.md` cita `AlpineThis` e `--green`, que não existem.
- Nenhum dos dois menciona os testes de navegador (`npm run test:e2e`, que exige o build antes).
- Faltam as versões 1.0.5 e 1.0.6 no changelog.

## Entrega 3: acessibilidade, segurança e SEO

- **Segurança:** falta Content-Security-Policy. O Alpine padrão exige `unsafe-eval`; a alternativa é `@alpinejs/csp`, que obriga a mover expressões do `index.html` para o TypeScript. Hospedar as fontes localmente evita chamadas ao Google.
- **Contraste:** o botão "Abrir" tem 3,23:1 e o DDI na lista, 3,07:1. O mínimo AA é 4,5:1. O handoff de design define essas cores como finais, então a mudança precisa de decisão.
- **Acessibilidade:** a mensagem não tem rótulo, o erro não está ligado ao campo, a lista de países não aceita setas e falta `prefers-reduced-motion`.
- **Telas de 320px:** o card tem largura mínima de 340px e não cabe.
- **SEO:** faltam favicon, Open Graph e `404.html`. Hoje URLs inexistentes respondem 200.

## Depois: estrutura do código

Vite + TypeScript + Alpine é adequado ao tamanho do projeto; não há motivo para migrar para outro framework.

- **`main.ts` concentra demais** (392 linhas): separar `countries.ts` e `history.ts`. O histórico lido do `localStorage` também não é validado item a item.
- **`isValid` não é usada no app:** `generate()` tem regras próprias. Unificar ou remover.
