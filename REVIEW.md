# Revisão do zzlink_web (v1.0.7)

Data: 2027-01-01. Código analisado: commit `dce68fb`. As linhas citadas se referem a essa versão.

**A base é boa, mas o site publicado gera links errados em dois casos comuns.** Eles devem ser corrigidos antes de qualquer melhoria de estrutura. As verificações rodaram numa cópia do projeto, e os bugs foram testados em `zapzaplink.pages.dev`.

| Verificação | Resultado |
|---|---|
| Lint, build | ✅ Passam |
| Testes | ✅ 21 passam, mas só cobrem `phone.ts` e `toast.ts` |
| `format:check` | ❌ Falha em `src/style.css` (não roda no CI) |
| `npm audit` | ⚠️ 3 moderadas, todas do Vitest (só desenvolvimento) |
| CI | ✅ Passa no commit analisado, após falhas seguidas desde junho |

## 🔴 Crítico: links errados

| Bug | Exemplo | Causa |
|---|---|---|
| **Outros países recebem o 55 do Brasil** | EUA `2025550123` vira `wa.me/5512025550123` | `toWaUrl` adiciona 55 a tudo que não começa com 55 (`src/phone.ts:16`) |
| **Colar número com +55 gera outro número** | `+55 11 91234-5678` vira `wa.me/5555119123456` | O DDI colado conta como DDD e o final é cortado (`src/main.ts:170`) |

- **Correção do primeiro:** `toWaUrl` deve receber o número completo e nunca adivinhar o DDI.
- **Correção do segundo:** remover o DDI colado antes de limitar os dígitos e tirar o `maxlength="15"`. Ele também corta números estrangeiros acima de 12 dígitos.
- **Histórico:** links errados já salvos no navegador dos usuários continuam lá.

## 🟠 Importante

| Achado | Onde | Correção |
|---|---|---|
| Editar a mensagem depois de gerar mantém o link antigo | `index.html:183` | Limpar o resultado quando a mensagem mudar |
| `init()` roda duas vezes, e o QR é desenhado 2x por abertura | `index.html:29` | Remover `x-init="init()"`; o Alpine já chama `init()` |
| Esc rouba o foco do campo mesmo com o modal fechado | `index.html:437` | Remover o foco manual; o `x-trap` já o devolve |
| Clicar fora não fecha a lista de países | `index.html:29` | Mover `@click.outside` para `.zz-country-wrap` |
| `x-cloak` existe no CSS, mas não é usado; modal e lista podem piscar ao carregar | `index.html` | Aplicar nos elementos com `x-show` |
| Sem o CDN, o QR abre em branco e sem aviso | `src/qr.ts:14` | Usar biblioteca do npm e tratar o erro |

## 📦 Bibliotecas

- **Trocar o QRious pelo `qrcode`.** O QRious é GPL-3.0 (o projeto é MIT) e vem de CDN sem verificação de integridade (SRI). O `qrcode` é MIT e já está instalado, mas sem uso. O comentário "no npm package exists" em `src/qr.ts` está errado.
- **Remover `@types/qrcodejs`.** Manter `@types/qrcode` se a troca for feita.
- **Usar `@types/alpinejs`** no lugar do `alpine.d.ts` manual.
- **Atualizar já** Vitest 4.1.12 (conferir o audit depois) e Alpine 3.17. TypeScript 7, Vitest 5 e unicorn 81 podem esperar, um por vez.
- **Considerar remover `eslint-plugin-prettier`**: o Prettier já roda no lint-staged.

## 🏗️ Estrutura e configuração

Vite + TypeScript + Alpine é adequado ao tamanho do projeto; não há motivo para migrar para outro framework.

- **`main.ts` concentra demais:** separar `countries.ts` e `history.ts`. O histórico lido do `localStorage` também não é validado item a item.
- **Testes não cobrem o que quebrou:** testar `toWaUrl` com outros países e adicionar um teste de navegador (Playwright) para gerar, colar e abrir o QR.
- **`isValid` não é usada no app:** `generate()` tem regras próprias. Unificar.
- **`package.json`:** faltam `"type": "module"` (o Vite já avisa), `"private": true` e `engines`.
- **CI:** incluir `format:check` e `permissions: contents: read`. Estender o lint aos arquivos de configuração, que hoje têm 9 erros de formatação.
- **`design_handoff_zzlink/`:** mover para `docs/`.

## 🔒 Segurança, acessibilidade e SEO

- **Segurança:** falta Content-Security-Policy. O Alpine padrão exige `unsafe-eval`; a alternativa é `@alpinejs/csp`. Hospedar as fontes localmente evita chamadas ao Google.
- **Contraste:** o botão "Abrir" tem 3,23:1 e o DDI na lista, 3,07:1. O mínimo AA é 4,5:1.
- **Acessibilidade:** a mensagem não tem rótulo, o erro não está ligado ao campo, a lista não aceita setas e falta `prefers-reduced-motion`.
- **Telas de 320px:** o card tem largura mínima de 340px e não cabe.
- **SEO:** faltam favicon, Open Graph e `404.html`. Hoje URLs inexistentes respondem 200.

## 📝 Documentação desatualizada

- `README.md` e `CLAUDE.md` dizem que o Alpine vem de CDN, que o QR usa QRCode.js e que não há dependências de runtime. Nada disso vale mais.
- O README promete geração automática ao digitar, mas é preciso clicar em "Gerar link".
- O `CLAUDE.md` cita `AlpineThis` e `--green`, que não existem.
- Faltam as versões 1.0.5 e 1.0.6 no changelog.

## Ordem sugerida

1. Corrigir os dois bugs de link, com testes.
2. Corrigir os itens importantes e trocar o QRious.
3. Ajustar CI, `package.json` e documentação.
4. Tratar acessibilidade, CSP e SEO.
5. Separar o `main.ts` e fazer as atualizações maiores.
