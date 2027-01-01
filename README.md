# Leitor de EPUB em voz alta · EPUB Reader, Read Aloud

> [Português](#-português) · [English](#-english)

---

## 🇧🇷 Português

Leitor de EPUB que roda direto no navegador, lê o livro em voz alta usando as vozes do próprio dispositivo e acompanha a leitura destacando frase e palavra em tempo real — com suporte a imagens e quadros de código no estilo Kindle.

### Funcionalidades

- **Leitura local de `.epub`** — o arquivo é processado diretamente no navegador, sem envio para servidores.
- **Texto para fala (TTS) interativo** — clique em qualquer palavra para começar a ouvir a partir dela.
- **Destaque sincronizado** — realça a frase atual e a palavra falada, exibindo-a também em tamanho grande no rodapé.
- **Controles de áudio** — escolha a voz e ajuste velocidade, volume e tom.
- **Recuperação automática de voz** — tenta outra voz em português caso a selecionada não responda.
- **Interface bilíngue (PT / EN)** — seletor no topo para alternar toda a interface entre português e inglês, com preferência salva no navegador.
- **Imagens do livro** — exibe imagens (`<img>`, `<figure>` e `<svg><image>`) com legenda e ampliação ao clicar (*lightbox*), sem que o TTS tente lê-las.
- **Quadros de código no estilo Kindle** — exibe blocos de código (`<pre>`, `<figure><pre>` e classes comuns de EPUB) preservando indentação, quebras de linha, rótulo de linguagem e botão de copiar, além de destacar código inline (`<code>`, `<kbd>`, `<samp>`, `<tt>`) integrado à leitura.
- **Navegação e progresso** — seletor de capítulos e contador de páginas estimadas (250 palavras por página).
- **Busca completa** — pesquisa em todos os capítulos ignorando acentos e maiúsculas/minúsculas (até 20 resultados por capítulo).
- **Tema claro e escuro** — acompanha automaticamente a preferência do sistema.

### Atalhos

| Tecla | Ação |
|---|---|
| `P` | Ouvir ou pausar |
| `→` / `←` | Aumentar ou diminuir a velocidade |
| `↑` / `↓` | Aumentar ou diminuir o volume |
| `Esc` | Fechar a busca ou imagem ampliada |

### Estrutura do projeto

```text
index.html        # Marcação principal da interface
css/
  base.css        # Variáveis de tema (claro/escuro), tipografia e base
  layout.css      # Cabeçalho, rodapé, área de leitura e controles
  sidebar.css     # Painel lateral de busca e responsividade
  content.css     # Imagens, lightbox, quadros de código e código inline
js/
  i18n.js         # Traduções (Português / English) e seletor de idioma
  epub.js         # Parser de EPUB (texto, imagens, código e MIME types)
  tts.js          # Web Speech API, pontuação de vozes e fallback
  search.js       # Busca sem acentos e navegação por resultados
  app.js          # Estado, renderização, paginação e atalhos
```

### Tecnologias

- HTML, CSS e JavaScript puro (sem etapa de *build*)
- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API) para síntese de voz
- [JSZip](https://stuk.github.io/jszip/) para leitura do pacote `.epub`

### Limitações

- As vozes disponíveis dependem do navegador e do sistema operacional.
- Em alguns ambientes a síntese de voz pode não iniciar; o console registra logs com o prefixo `[TTS]` para diagnóstico.
- Vozes que não informam o evento de palavra usam destaque com tempo estimado.
- EPUBs protegidos por DRM não são suportados.
- Blocos de código extensos e imagens são exibidos apenas visualmente e pulados pela leitura automática em voz alta.

---

## 🇺🇸 English

A browser-based EPUB reader that reads books aloud using your device's built-in voices, highlighting the current sentence and word in real time — with support for book images and Kindle-style code blocks.

### Features

- **Local `.epub` reading** — files are parsed directly in the browser without uploading them to any server.
- **Interactive Text-to-Speech (TTS)** — tap or click any word to start listening from that exact point.
- **Synchronized highlighting** — highlights both the active sentence and word, also showing the current word in large type at the bottom.
- **Audio controls** — pick a voice and adjust speed, volume, and pitch.
- **Automatic voice fallback** — automatically retries another Portuguese voice if the selected one does not respond.
- **Bilingual UI (PT / EN)** — top language selector to switch the entire interface between Portuguese and English, saved in the browser.
- **Book images** — renders images (`<img>`, `<figure>`, and `<svg><image>`) with captions and a click-to-enlarge lightbox, skipped by TTS.
- **Kindle-style code blocks** — renders code blocks (`<pre>`, `<figure><pre>`, and common EPUB code classes) preserving indentation, line breaks, language label, and a copy button, plus inline code chips (`<code>`, `<kbd>`, `<samp>`, `<tt>`) integrated into prose reading.
- **Navigation & progress** — chapter dropdown and estimated page counter (250 words per page).
- **Full-book search** — accent- and case-insensitive search across every chapter (up to 20 matches per chapter).
- **Light & dark themes** — automatically follows your system color scheme.

### Shortcuts

| Key | Action |
|---|---|
| `P` | Listen or pause |
| `→` / `←` | Increase or decrease speed |
| `↑` / `↓` | Increase or decrease volume |
| `Esc` | Close search panel or enlarged image |

### Project structure

```text
index.html        # Main interface markup
css/
  base.css        # Theme variables (light/dark), typography, and base styles
  layout.css      # Header, footer, reader area, and controls
  sidebar.css     # Search sidebar and responsive layout
  content.css     # Images, lightbox, code cards, and inline code
js/
  i18n.js         # Translations (Português / English) and language selector
  epub.js         # EPUB parser (text, images, code blocks, and MIME types)
  tts.js          # Web Speech API, voice scoring, and fallback
  search.js       # Accent-insensitive search and jump navigation
  app.js          # State, rendering, pagination, and keyboard shortcuts
```

### Technologies

- Vanilla HTML, CSS, and JavaScript (no build step)
- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API) for speech synthesis
- [JSZip](https://stuk.github.io/jszip/) for unpacking `.epub` archives

### Limitations

- Available voices depend on your browser and operating system.
- In some environments speech synthesis may fail to start; check the browser console for `[TTS]` logs to help diagnose issues.
- Voices without word boundary events fall back to estimated highlight timing.
- DRM-protected EPUB files are not supported.
- Block code listings and images are displayed visually and skipped during automatic read-aloud.
