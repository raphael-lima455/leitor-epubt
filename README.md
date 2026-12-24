<<<<<<< HEAD
# leitor-epubt
Leitor de EPUB em HTML que lê o livro em voz alta, com destaque do texto, controle de velocidade e busca em todos os capítulos.
=======
# Leitor de EPUB em voz alta

Leitor de EPUB em um único arquivo HTML que lê o livro em voz alta usando as vozes do próprio navegador, destacando o texto enquanto lê.

## Funcionalidades

- Abre arquivos `.epub` direto no navegador (o livro não é enviado para nenhum servidor pelo leitor)
- Começa a leitura na palavra que você clicar
- Destaca a frase e a palavra atual, que também aparece em tamanho grande
- Permite escolher a voz e ajustar velocidade, volume e tom
- Navegação por capítulos e contador de páginas estimadas (250 palavras por página)
- Busca em todos os capítulos, sem diferenciar acentos e maiúsculas
- Tenta outra voz em português se a escolhida não responder
- Modo claro e escuro

## Como usar

1. Baixe o arquivo `leitor-epub-voz.html`.
2. Abra no navegador, com internet.
3. Clique em **Abrir EPUB** e escolha o livro.
4. Clique em uma palavra para começar a ouvir.

## Atalhos

| Tecla | Ação |
|---|---|
| `P` | Ouvir ou pausar |
| `→` / `←` | Aumentar ou diminuir a velocidade |
| `↑` / `↓` | Aumentar ou diminuir o volume |
| `Esc` | Fechar a busca (com o cursor no campo) |

## Tecnologias

- HTML, CSS e JavaScript puro
- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API) para a síntese de voz
- [JSZip](https://stuk.github.io/jszip/) para abrir o EPUB

## Limitações

- As vozes disponíveis dependem do navegador e do sistema operacional.
- Em alguns ambientes a voz pode não iniciar. O console mostra registros com o prefixo `[TTS]` para ajudar no diagnóstico.
- Algumas vozes não informam a palavra atual; nesses casos o destaque é estimado.
- EPUBs com DRM não são suportados.
- Imagens e a formatação original do livro não são exibidas.
>>>>>>> 7ae85ce (First commit)
