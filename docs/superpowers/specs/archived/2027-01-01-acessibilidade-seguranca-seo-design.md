# Entrega 3: acessibilidade, segurança e SEO

Data: 2027-01-01. Base: `dev`. Origem: [REVIEW.md](../../../../REVIEW.md).
Status: aprovado em 2027-01-01.

## Intenção

Deixar o site utilizável com teclado, leitor de tela e telas de 320px, protegido contra código injetado e bem apresentado na aba e quando compartilhado. O fluxo de gerar links não muda.

## Abordagens consideradas

| Abordagem | Troca |
|---|---|
| **A. Uma entrega, com política restrita (escolhida)** | Revisão maior; um commit por tema, reversível sozinho |
| B. Visual primeiro, segurança depois | Publica o visual antes; altera o `index.html` duas vezes |
| C. Manter o Alpine atual e liberar `unsafe-eval` | Menos mudança; proteção bem mais fraca |

## Decisões do usuário

- O ícone do app (balão verde com seta) é o símbolo do site: topo da página, aba e imagem de compartilhamento.
- Caminho A.

## O que muda

### Segurança

- `@alpinejs/csp` no lugar de `alpinejs`, com o componente registrado por `Alpine.data`.
- Fontes Manrope e Space Grotesk servidas pelo site, instaladas pelo npm. Nenhuma chamada ao Google.
- Em `public/_headers`, para todas as páginas: Content-Security-Policy que só aceita recursos do próprio site, sem `unsafe-eval` nem `unsafe-inline`, e que impede exibir o site dentro de outro.
- Os testes de navegador recebem os cabeçalhos do próprio `_headers`. Qualquer bloqueio ou erro no console reprova.

### Cores

Todo texto passa a ter contraste de pelo menos 4,5:1, com cores da paleta atual:

| Elemento | Hoje | Novo |
|---|---|---|
| "Abrir" | `#16A36F` (3,23:1) | `#0E875C`; hover `#0B6B4A` |
| "Copiado!" | `#16A36F` (3,23:1) | `#0B6B4A` |
| "Gerar link" e "Baixar PNG" | gradiente a partir de `#15A371` (3,23:1 no topo) | `#0E875C` → `#0B6B4A` |
| DDI na lista | `#8A968E` (3,07:1) | `#5C6B62` |
| "Gerador de links" | `#5E8E78` (3,74:1) | `#5C6B62` |
| Erro no aviso | `#D02B2B` sobre `#FCE9E9` (4,42:1) | vermelho um pouco mais escuro, só ali |

As bordas claras dos campos ficam como estão: rótulo e texto de exemplo já os identificam.

### Acessibilidade

- **Mensagem:** rótulo próprio; o botão que a mostra informa se está aberta.
- **Erro:** ligado ao campo de telefone, que fica marcado como inválido.
- **Lista de países:** o botão anuncia o país escolhido. Ao abrir, o foco vai para ele. Setas, Home e End percorrem; Enter ou Espaço escolhe; Esc fecha. Nos dois casos, o foco volta ao botão.
- **Histórico:** "Copiar" e "Excluir" dizem de qual número se trata.
- **Animações:** desligadas para quem pede menos movimento no sistema.

### Telas de 320px

Nada passa da largura da tela: o card encolhe, os três botões do resultado empilham quando não cabem e o QR Code diminui no modal. O PNG baixado não muda.

### Ícone, compartilhamento e 404

- Ícone redesenhado em SVG, com a mesma forma e cores chapadas, para o topo, a aba e a tela inicial do celular.
- Open Graph com título, descrição e imagem de 1200×630 com ícone, "ZZLink" e a frase do site. URL canônica `https://zapzaplink.pages.dev/`.
- Descrição da página corrigida: "número", com acento.
- `404.html` com o visual do site e um link para o início. O Cloudflare passa a responder 404 para endereços inexistentes.

### Documentação

README, `AGENTS.md`, `CHANGELOG.md`, paleta do handoff de design e remoção da seção da entrega 3 do `REVIEW.md`.

## Verificação

- Testes de navegador para teclado, rótulos, erro ligado ao campo, largura de 320px (página, lista e modal), 404 e política de segurança.
- Contraste calculado a partir das cores realmente exibidas, não só das listadas aqui.
- Antes de publicar: confirmar que o Cloudflare não injeta scripts próprios, como o de estatísticas, que a política bloquearia.
- Depois de publicar: conferir cabeçalhos, status 404 e a prévia ao compartilhar.

## Fora do escopo

Dividir o `main.ts`, mudar o fluxo de gerar links, funcionar sem internet, trocar o ícone do app e alterar o nome "ZZLink".
