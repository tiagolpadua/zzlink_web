# Revisão do zzlink_web: pendências

Revisão original em 2027-01-01, sobre o commit `dce68fb` (v1.0.7). Atualizada no mesmo dia, após a entrega 2: só estão aqui os itens ainda pendentes. O que já foi corrigido está em "Não lançado" no [CHANGELOG.md](CHANGELOG.md).

| Verificação | Resultado |
|---|---|
| Lint, build | ✅ Passam |
| Testes | ✅ 66 unitários e 32 de navegador passam |
| Formatação | ✅ Passa |
| `npm audit` | ✅ Sem vulnerabilidades |

`npm run verify` roda tudo, menos o `npm audit`, e é o mesmo comando do CI.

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
