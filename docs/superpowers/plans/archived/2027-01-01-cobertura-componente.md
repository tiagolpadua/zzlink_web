# Cobertura de todo o código: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Pelo menos 75% das linhas de todo o código cobertas por testes unitários, sem exclusões.

**Architecture:** O `main.ts` é dividido em `countries.ts`, `history.ts` e `zzlink.ts` (o componente, sem Alpine). Os testes rodam no Node e simulam só o que o componente usa do navegador.

**Tech Stack:** TypeScript 6, Vitest 4, `@alpinejs/csp` 3.17. Nenhuma dependência nova.

**Spec:** [2027-01-01-cobertura-componente-design.md](../../specs/archived/2027-01-01-cobertura-componente-design.md)

## Global Constraints

- Nenhuma mudança em `index.html`, `e2e/`, textos da interface ou dependências.
- Chave `zzlink_history` e formato `{ id, link, display, ts }` iguais.
- Comentários no código em inglês, textos da interface em português.

## Review Focus

1. Histórico salvo com alguns itens estragados: os bons continuam. (Tarefa 1)
2. Armazenamento bloqueado ou cheio: o link é gerado mesmo assim. (Tarefas 1 e 2)
3. Fechar o QR Code enquanto carrega: nada aparece depois. (Tarefa 2)
4. Editar um número no meio: o cursor fica onde estava. (Tarefa 2)
5. Compartilhamento cancelado ou inexistente: sem erro, e copia quando não há como compartilhar. (Tarefa 2)

---

### Task 1: Países e histórico

**Files:** Create `src/countries.ts`, `src/history.ts`, `src/countries.test.ts`, `src/history.test.ts`

**Interfaces — Produces:**
- `interface Country`, `COUNTRIES: Country[]`, `placeholderFor(country): string`, `formatNational(country, digits): string`, `minDigits(country): number`
- `interface HistoryItem`, `HISTORY_MAX = 20`, `loadHistory(): HistoryItem[]`, `saveHistory(items): void`, `addToHistory(items, item): HistoryItem[]`, `relativeTime(ts, now?): string`

- [x] Testes: exemplo, máscara e mínimo de Brasil (10) e outro país (7); histórico ausente, JSON inválido, não lista, itens estragados no meio de bons, leitura e gravação que falham; link repetido vai para o topo; no máximo 20; cada faixa de data relativa
- [x] Confirmar que falham por falta dos módulos
- [x] Implementar, confirmar que passam e commitar

### Task 2: Componente

**Files:** Create `src/zzlink.ts`, `src/zzlink.test.ts`, `src/qr.test.ts`. Modify `src/main.ts`, `vite.config.ts`

**Interfaces — Consumes:** tudo da tarefa 1. **Produces:** `createZzlink(): ZZLinkState`, `interface ZZLinkData`

- [x] Testes do componente para geração, erros, digitação, países, mensagem, cópia, compartilhamento, QR Code, histórico e limpeza, incluindo os casos de Review Focus
- [x] Testes de `qr.ts` com a biblioteca `qrcode` simulada
- [x] Confirmar que os do componente falham por falta do módulo
- [x] Mover o componente e deixar no `main.ts` só o registro
- [x] Remover as exclusões de `main.ts` e `qr.ts` no `vite.config.ts`
- [x] `npm run verify` passa, com os 67 testes de navegador sem alteração; commitar

### Task 3: Documentação

**Files:** Modify `AGENTS.md`, `README.md`, `REVIEW.md`, `CHANGELOG.md`

- [x] `AGENTS.md`: módulos, escopo dos testes e desvio removido ("Deviations: none")
- [x] `README.md`: estrutura; `REVIEW.md`: pendência resolvida; `CHANGELOG.md`: correção do histórico
- [x] Arquivar spec e plano, commitar, trazer `dev` e rodar `npm run verify`
