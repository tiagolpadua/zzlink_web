# Revisão do zzlink_web: pendências

Revisão original em 2027-01-01, sobre o commit `dce68fb` (v1.0.7). Atualizada no mesmo dia, após a divisão do `main.ts`. Só estão aqui os itens ainda pendentes. O que já foi corrigido está em "Não lançado" no [CHANGELOG.md](CHANGELOG.md).

| Verificação | Resultado |
|---|---|
| Lint, build | ✅ Passam |
| Testes | ✅ 138 unitários e 67 de navegador passam |
| Formatação | ✅ Passa |
| `npm audit` | ✅ Sem vulnerabilidades |

`npm run verify` roda tudo, menos o `npm audit`, e é o mesmo comando do CI.

## Depois: estrutura do código

Vite + TypeScript + Alpine é adequado ao tamanho do projeto; não há motivo para migrar para outro framework.

- **`isValid` não é usada no app:** `generate()` tem regras próprias. Unificar ou remover.
- **Teste de navegador intermitente:** "warns when the link does not fit and recovers on the next link" (`e2e/qr.spec.ts`) falhou uma vez em 2027-01-01, com a máquina carregada. O segundo clique em "Gerar link" deu foco ao botão, mas não gerou o link. Não se repetiu em centenas de execuções, e a causa não foi encontrada. Se voltar, rodar com `npx playwright test --trace=retain-on-failure` e ver se o clique também pode se perder no uso real.
