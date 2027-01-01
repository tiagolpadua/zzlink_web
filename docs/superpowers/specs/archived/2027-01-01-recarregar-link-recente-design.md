# Recarregar um link recente no card — design

Aprovado em 2027-01-01.

## Intenção

Um link recente só pode ser copiado ou excluído. Quem quer abrir, compartilhar ou ver o QR Code de um link antigo precisa digitar o número de novo. Clicar no item deve trazê-lo de volta ao card principal, como se a pessoa tivesse digitado o número e clicado em "Gerar link".

## Comportamento

- O item inteiro, menos a lixeira, é um botão que recarrega o link.
- País, número e mensagem voltam aos campos e o resultado aparece pronto. O que estava no card é substituído. Um link sem mensagem limpa e fecha o campo de mensagem.
- O botão "Copiar" sai da lista. A lixeira continua.
- A página rola até o resultado e o foco do teclado vai para ele.
- O item mantém a posição e o horário na lista.
- Se o número salvo não for válido (links de versões antigas), ele vai para o campo com o erro normal, sem gerar link, e o foco vai para o campo.

## Restrições

- O formato salvo em `localStorage` não muda: número e mensagem são lidos do próprio link.
- O `$watch` de `message` apaga o resultado de forma assíncrona. O recarregamento não pode perder o resultado por isso, e editar a mensagem depois ainda deve descartá-lo.
- CSP do Alpine: lógica em `zzlink.ts`, não no HTML.
- Acessibilidade: botão com nome que inclui o número, contraste mínimo de 4,5:1, uso por teclado, 320px e sem animação para quem pede menos movimento.

## Abordagens

1. **Recarregar no card (escolhida):** reaproveita todas as ações do card. Copiar passa de um clique para dois.
2. **Clicar abre o WhatsApp:** não resolve QR Code nem compartilhamento, e um toque errado tira a pessoa do site.
3. **QR Code e compartilhar em cada item:** repete os botões do card em uma lista estreita.

## Fora do escopo

Mudar o formato do histórico, mostrar a mensagem na lista e abrir o WhatsApp direto pela lista.

## A cargo de quem implementa

Nomes, estilos de foco e ponteiro, e a forma de rolar a página.
