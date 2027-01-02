# Foco inicial e botão de colar — design

## Por quê

Chegar ao link com menos toques, principalmente no celular, onde colar exige segurar o campo e escolher no menu.

## O que muda

### Foco ao carregar

- No computador, o cursor já começa no campo do telefone, sem rolar a página.
- Em aparelhos de toque, nada muda: o teclado cobriria a tela.
- A distinção usa `matchMedia('(hover: hover) and (pointer: fine)')`.

### Botão de colar

- Ícone dentro do campo, no lugar do X. Com o campo vazio aparece o "colar"; com qualquer texto, o X.
- Nome acessível: "Colar número". Ícone verde da marca e área de toque de 44px, sem aumentar o desenho.
- Colar só preenche. Valem as regras de hoje para texto colado: trocar de país com `+` ou `00`, e mostrar o erro quando o número não serve.
- Depois de colar, o foco vai para "Gerar link": o botão de colar some, e assim o teclado do celular não abre.

### Casos de exceção

| Caso | Comportamento |
| --- | --- |
| Permissão negada ou falha na leitura | Aviso: "Não foi possível colar. Cole direto no campo." |
| Texto sem nenhum dígito | Aviso: "Nenhum número para colar." O campo continua vazio |
| A pessoa digitou enquanto o navegador pedia permissão | O que ela digitou fica; o texto colado é ignorado |
| Navegador sem leitura da área de transferência | O botão não aparece |

## Fora do escopo

- Gerar o link ao colar, ler a área de transferência sem um toque e mudar o X.

## Limites

- O iPhone mostra um balão "Colar" e o Chrome pede permissão. O site não pode evitar isso.
- O texto lido não sai do aparelho.
- Nenhuma dependência nova, e a política de segurança continua igual.

## Caminhos considerados

1. **Ícone no lugar do X (escolhido pelo dono):** não ocupa espaço novo. É menos óbvio que uma palavra, o que a cor e a área de toque compensam.
2. **Botão com a palavra, abaixo do campo:** mais claro, mas disputa atenção com "Adicionar mensagem" e pode quebrar a linha em telas estreitas.
3. **Colar e X juntos no campo:** descartado, porque cobririam parte do número em 360px.

Para o foco, o atributo `autofocus` foi descartado porque valeria também para o celular. Entre só preencher e já gerar o link, o dono escolheu só preencher, para conferir o número antes.

## Verificação

- Testes unitários: colar número nacional e internacional, cada caso de exceção, e o foco com e sem mouse.
- Testes de navegador: colar de verdade no Chromium, troca entre os dois botões, telas de 320px e 360px, acessibilidade.
- À mão, pelo dono, na prévia do Cloudflare: um iPhone e um Android. Os testes automáticos só cobrem o Chromium.
