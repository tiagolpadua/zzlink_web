# Web Analytics do Cloudflare — design

Aprovado em 2027-01-01.

## Intenção

Hoje o site não mede nada. O dono do site quer acompanhar o uso pelo caminho mais simples: visitas, origem, páginas, países, navegadores e desempenho, sem registrar o que cada pessoa faz.

## Comportamento

- O Cloudflare insere o script de medição nas páginas que publica. Nada muda na tela.
- O script não entra no repositório nem no build. `npm run dev`, `npm run preview` e os testes continuam sem acessar outros sites.
- Se o script for bloqueado ou falhar, o site funciona igual.

## Mudanças

- **`public/_headers`:** `script-src` passa a aceitar `https://static.cloudflareinsights.com`, e `connect-src`, `https://cloudflareinsights.com`. Nada mais é liberado.
- **`e2e/security.spec.ts`:** um teste confere que esses são os únicos domínios externos da política. O teste "requests nothing from other sites" continua como está.
- **`README.md` e `AGENTS.md`:** corrigir o que dizem sobre não usar outros domínios e explicar como ligar a medição.
- **`CHANGELOG.md`:** registrar em "Não lançado".

## Restrições

- Telefone e mensagem não podem ser enviados. O endereço da página nunca os contém, e o Web Analytics não registra query strings nem eventos próprios.
- A política continua sem `unsafe-inline` e `unsafe-eval`.
- Ligar a medição no painel do Cloudflare e publicar dependem do dono do site.

## Abordagens

1. **Inserção automática pelo Cloudflare Pages (escolhida):** só a política muda, sem token no código. Os testes locais não exercitam o script real, então a conferência final é no site publicado.
2. **Script no código, com token:** permite limitar a medição ao endereço de produção, mas acrescenta código e um token ao repositório, e exige uma exceção nos testes.
3. **Google Analytics:** registra ações como copiar o link, mas usa cookies e pede consentimento. Descartado em favor do caminho mais simples.

## Conferência depois de publicar

1. Ligar em **Workers & Pages** → `zapzaplink` → **Metrics** → **Web Analytics** → **Enable**. O script entra na publicação seguinte.
2. Abrir o site e confirmar que o script carrega, que o envio funciona, que o console não mostra bloqueios e que nenhum cookie é criado.
3. Ver se o envio usa `cloudflareinsights.com` ou o próprio site. Se for o próprio site, retirar o domínio de `connect-src`.
4. Ver se o endereço de `dev` também é medido. A documentação não diz. Se for, separar pelo endereço no painel.

## Fora do escopo

Eventos próprios, funil, aviso de cookies, página de privacidade e comparação com o app ZapLink.

## A cargo de quem implementa

A forma do teste e o texto da documentação.
