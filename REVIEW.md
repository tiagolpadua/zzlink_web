# Revisão do zzlink_web: pendências

Revisão original em 2027-01-01, sobre o commit `dce68fb` (v1.0.7). Atualizada no mesmo dia, após a entrega 3: só estão aqui os itens ainda pendentes. O que já foi corrigido está em "Não lançado" no [CHANGELOG.md](CHANGELOG.md).

| Verificação | Resultado |
|---|---|
| Lint, build | ✅ Passam |
| Testes | ✅ 66 unitários e 61 de navegador passam |
| Formatação | ✅ Passa |
| `npm audit` | ✅ Sem vulnerabilidades |

`npm run verify` roda tudo, menos o `npm audit`, e é o mesmo comando do CI.

## Depois: estrutura do código

Vite + TypeScript + Alpine é adequado ao tamanho do projeto; não há motivo para migrar para outro framework.

- **`main.ts` concentra demais** (429 linhas): separar `countries.ts` e `history.ts`. O histórico lido do `localStorage` também não é validado item a item.
- **`isValid` não é usada no app:** `generate()` tem regras próprias. Unificar ou remover.
