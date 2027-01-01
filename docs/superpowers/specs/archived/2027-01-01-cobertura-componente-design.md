# Cobertura de todo o código

Data: 2027-01-01. Base: `dev`. Origem: desvio registrado no [AGENTS.md](../../../../AGENTS.md) e pendência do [REVIEW.md](../../../../REVIEW.md).
Status: direção aprovada em 2027-01-01, com o pedido para executar a tarefa.

## Intenção

Cobrir pelo menos 75% das linhas de todo o código com testes unitários e remover as exclusões de `main.ts` e `qr.ts`. Hoje, sem elas, a cobertura é de 19,39%. Quem usa o site não deve notar diferença.

## Abordagens consideradas

| Abordagem | Troca |
|---|---|
| **A. Componente em módulo próprio, testado no Node (escolhida)** | Sem dependência nova; os testes simulam a parte do navegador que o componente usa |
| B. Instalar `jsdom` e testar o `main.ts` inteiro | Simula mais do navegador, mas repete o que os testes em `e2e/` já fazem em um navegador real |
| C. Só separar países e histórico | Menor, mas não chega a 75%: o resto do `main.ts` continua sem testes |

## O que muda

- `src/countries.ts`: lista de países, exemplo de número, máscara e mínimo de dígitos de cada um.
- `src/history.ts`: leitura, gravação, inclusão e data relativa do histórico.
- `src/zzlink.ts`: o componente, sem importar o Alpine.
- `src/main.ts`: só importa o estilo, registra o componente e inicia o Alpine.
- Itens inválidos no histórico salvo são descartados, e os válidos ficam. O formato gravado não muda.

## O que não muda

Textos, aparência, `index.html`, chave do `localStorage` e dependências. Os 67 testes de navegador passam sem alteração.
`isValid`, sem uso no app, continua como pendência no `REVIEW.md`.
