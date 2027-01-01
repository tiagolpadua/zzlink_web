# Entrega 1: comportamento e QR

Data: 2027-01-01. Base: commit `a1f3145`. Origem: [REVIEW.md](../../../../REVIEW.md).
Status: aprovado em 2027-01-01. As regras marcadas com † foram acrescentadas ao escrever o plano; as marcadas com ‡, após a revisão da branch.

## Intenção

Fazer o ZZLink nunca entregar um link errado em silêncio, corrigir os bugs de interface da revisão e impedir que voltem. É a primeira de três entregas; depois vêm CI, configuração e documentação, e por fim acessibilidade, segurança e SEO.

**Não pode acontecer:** gerar um link para um número diferente do que a pessoa digitou ou colou com DDI.

## Abordagens consideradas

| Abordagem | Troca |
|---|---|
| A. Correções no lugar | Menor diff, mas a ligação HTML/Alpine continua sem teste |
| **B. Correções no lugar + testes de navegador (escolhida)** | Protege o que quebrou; custa uma dependência de dev e um CI mais lento |
| C. Separar o `main.ts` antes de corrigir | Código mais limpo, mas mistura refatoração e correção num diff grande |

Motivo da recomendação aceita: os bugs estão na ligação entre HTML e Alpine, fora do alcance dos testes unitários.

## Comportamento

### Número com DDI

Vale para entradas que começam com `+` ou `00`, coladas ou digitadas:

| Situação | Resultado |
|---|---|
| DDI de um país da lista | O seletor muda para esse país e o campo fica só com o número nacional |
| DDI ainda incompleto (`+`, `+3`, `+35`) | O texto fica como digitado, sem erro |
| DDI fora da lista (`+49 …`) | O texto fica no campo, aparece "Código de país não disponível." e nenhum link é gerado |
| "Gerar link" com DDI incompleto | Erro de número incompleto, nenhum link |
| † Dígitos demais, com ou sem DDI (‡) | O texto fica no campo, aparece "Número longo demais. Confira o número." e nenhum link é gerado |
| ‡ `+` depois de um dígito, ou dígitos depois de uma palavra (`Casa 2: +351…`, `… r. 5`) | O texto fica no campo, aparece "Número inválido. Confira o número." e nenhum link é gerado |
| ‡ DDI editado na frente de um número já preenchido | O país só muda ao sair do campo ou gerar o link |

- ‡ Nenhum dígito digitado ou colado é cortado em silêncio.
- Hoje a máscara apaga o `+` assim que ele é digitado; isso precisa mudar para a regra valer na digitação.
- `+1` seleciona Estados Unidos, inclusive para números do Canadá. O link sai correto.
- Sem `+` ou `00`, vale o país selecionado. No Brasil, um `55` na frente de um número completo é lido como DDI. ‡ Com 12 dígitos começando em `559`, não dá para saber se é DDI ou o DDD 55 com um dígito a mais, e o app mostra erro.
- † O zero antes do número nacional é descartado: `011 91234-5678` e, ‡ nos demais países, `+44 (0)7400 123456`. Hoje ele causa o corte do último dígito.

### Interface

- **Mensagem:** editar ou remover a mensagem depois de gerar limpa o resultado.
- **Inicialização:** remover `x-init="init()"`; o Alpine já chama `init()`.
- **Esc:** um único tratamento, que fecha a lista e o modal. Com ambos fechados, o foco não muda. Ao fechar o modal, o `x-trap` devolve o foco ao botão "QR Code".
- **Lista de países:** fecha ao clicar fora dela, em qualquer ponto da página.
- **Carregamento:** `x-cloak` em todos os elementos que começam ocultos.
- **Copiar pelo histórico:** não muda mais o botão do resultado para "Copiado!".

### QR Code

- Trocar o QRious do CDN pelo `qrcode` do npm, importado sob demanda ao abrir o modal.
- Manter a aparência: 240×240, nível M, `#0F1E18` sobre branco.
- Se a biblioteca não carregar ou o link for longo demais para um QR, mostrar "Não foi possível gerar o QR Code." dentro do modal.
- "Baixar PNG" fica desabilitado até o QR estar pronto.
- Fechar o modal antes do fim do carregamento não deixa QR antigo nem erro para a próxima abertura.
- Remover o `<script>` do CDN, a declaração global e `@types/qrcodejs`.

## Testes

- **Unitários:** detecção de DDI, cobrindo todos os países da lista, DDI incompleto e DDI desconhecido.
- **Navegador:** Playwright, só Chromium, em `e2e/`, contra o build servido por `vite preview`. Novo script `npm run test:e2e`.
- **Casos de navegador:**
  1. Gerar link no Brasil e em outro país.
  2. Colar e digitar número com DDI de outro país da lista.
  3. DDI fora da lista mostra erro e não gera link.
  4. Editar a mensagem limpa o resultado.
  5. Esc com o modal fechado mantém o foco; com ele aberto, fecha e devolve o foco.
  6. Clicar fora fecha a lista de países.
  7. Abrir o QR desenha o código e o download funciona.
  8. Falha ao carregar o QR mostra o aviso.
- **CI:** instalar o Chromium e rodar os testes de navegador depois do build.
- **Manual:** ler um QR gerado com a câmera de um celular.

## Fora do escopo

- Limpar links errados já salvos no histórico: não dá para identificá-los com certeza.
- Separar o `main.ts` em módulos, além do necessário para estas correções.
- Adicionar países à lista ou validar números por país.
- Contraste, CSP, fontes, SEO, `README.md` e `CLAUDE.md`: ficam para as entregas 2 e 3.

## Decisões deixadas para quem implementar

- Como representar no estado o DDI incompleto ou desconhecido.
- Nomes de funções e organização dos arquivos de teste.

O `CHANGELOG.md` recebe as mudanças em "Não lançado".
