# Entrega 2: CI, configuração e documentação

Data: 2027-01-01. Base: commit `1187edc`. Origem: [REVIEW.md](../../../../REVIEW.md).
Status: aprovado em 2027-01-01.

## Intenção

Deixar o projeto com uma única verificação, igual localmente e no CI, e com documentação que descreve o código atual. Nada muda para quem usa o site.

## Abordagens consideradas

| Abordagem | Troca |
|---|---|
| **Corrigir tudo de uma vez, em commits pequenos (escolhida)** | Uma verificação só; cada commit pode ser revertido sozinho |
| Dividir em várias entregas | Repete a verificação sem reduzir risco |
| Incluir TypeScript 7, Vitest 5 e unicorn 81 | Mistura arrumação com mudanças que podem quebrar |

## O que muda

- **CI:** roda `npm run verify`, com `permissions: contents: read`.
- **Lint:** cobre `src/`, `e2e/` e os arquivos de configuração, sem erros.
- **Prettier:** sai o `eslint-plugin-prettier`; fica o `eslint-config-prettier`. `format` e `format:check` cobrem os mesmos arquivos do lint, mais CSS e `index.html`.
- **lint-staged:** cobre TypeScript em qualquer pasta, CSS e `index.html`.
- **Bibliotecas:** Alpine e `@alpinejs/focus` 3.17, Vitest 4.1.12 e `@types/alpinejs` no lugar de `src/alpine.d.ts`. `npm audit` sem vulnerabilidades.
- **`package.json`:** `"type": "module"`, `"private": true`, `engines.node` `^22.13.0 || >=24`.
- **Documentação:** README e `CLAUDE.md` conforme o código; versões 1.0.5 e 1.0.6 no changelog; recomendação de trabalhar por PR, porque o Cloudflare publica a `main` sem esperar o CI.
- **Pastas:** `design_handoff_zzlink/` vai para `docs/design_handoff_zzlink/`.
- **`REVIEW.md`:** remover a seção da entrega 2.

## Fora do escopo

Comportamento e aparência do site, versões maiores de dependências, regras de proteção de branch no GitHub e as entregas seguintes.
