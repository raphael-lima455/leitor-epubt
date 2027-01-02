(function (global) {
  const STR = {
    pt: {
      title: 'Leitor de EPUB em voz alta',
      find: 'Buscar',
      settings: 'Configurações',
      close: '✕ Fechar',
      searchPh: 'Buscar em todos os capítulos',
      open: 'Abrir EPUB',
      chapter: 'Capítulo',
      side: 'Busca no livro',
      lang: 'Idioma',
      empty: 'Abra um arquivo .epub. Depois, toque em qualquer palavra para ouvir a partir dela.',
      play: 'Ouvir',
      pause: 'Pausar',
      voice: 'Voz',
      rate: 'Velocidade',
      vol: 'Volume',
      pitch: 'Tom',
      page: (a, b) => 'Página ' + a + ' de ' + b,
      pageEmpty: 'Página –',
      keys: 'P: ouvir ou pausar. ← →: velocidade. ↑ ↓: volume.',
      opening: 'Abrindo…',
      noText: 'nenhum texto encontrado',
      openFail: e => 'Não consegui abrir este EPUB (' + e + '). Verifique se o arquivo não tem proteção DRM.',
      noVoice: 'Este navegador não tem voz. Tente o Edge ou o Chrome.',
      noVoicePt: 'Nenhuma voz em português disponível',
      noVoiceEn: 'Nenhuma voz do Google em inglês disponível',
      iframe: 'Para ouvir, abra esta página numa aba do Chrome, Edge ou Safari — o preview em iframe costuma bloquear a voz.',
      voiceFail: w => 'O navegador não iniciou nenhuma voz (' + w + '). Feche o navegador por completo e abra de novo.',
      voiceRetry: 'Essa voz não respondeu. Tentando outra…',
      searchFirst: 'Abra um livro primeiro.',
      searchCount: (n, c) => n + ' resultado(s) em ' + c + ' capítulo(s). Até 20 por capítulo.',
      searchNone: 'Nenhum capítulo tem esse trecho.',
      imageAlt: 'Imagem do livro',
      imageZoom: 'Clique para ampliar',
      codeLabel: 'Código',
      copyCode: 'Copiar',
      copiedCode: 'Copiado!',
      copyFail: 'Falha ao copiar',
      missingFile: p => 'Arquivo ausente: ' + p,
      noResponse: 'sem resposta',
      setChunk: 'Frases por bloco',
      setChunkVal: n => n === 1 ? '1 frase' : n + ' frases',
      setChunkHelp: 'Agrupa várias frases na mesma leitura para reduzir as pausas longas entre pontos nas vozes do Google.',
      setPause: 'Pausa entre blocos',
      setPauseHelp: 'Adiciona um intervalo extra (em ms) após cada frase ou bloco lido. Em 0 ms mantém o padrão atual.',
      setPauseMode: 'Suavizar pontuação (Google)',
      setPauseModeOff: 'Desativado (padrão)',
      setPauseModeSoft: 'Suave (pontos → vírgula, sem bullets)',
      setPauseModeContinuous: 'Contínuo (mínimo de pausas)',
      setPauseModeHelp: 'Troca pontos, dois-pontos, ponto e vírgula, travessões e bullets só no áudio (sem alterar o texto) para reduzir as pausas longas das vozes do Google.',
      setReset: 'Restaurar padrões'
    },
    en: {
      title: 'EPUB reader, read aloud',
      find: 'Search',
      settings: 'Settings',
      close: '✕ Close',
      searchPh: 'Search every chapter',
      open: 'Open EPUB',
      chapter: 'Chapter',
      side: 'Search the book',
      lang: 'Language',
      empty: 'Open an .epub file. Then tap any word to listen from there.',
      play: 'Listen',
      pause: 'Pause',
      voice: 'Voice',
      rate: 'Speed',
      vol: 'Volume',
      pitch: 'Pitch',
      page: (a, b) => 'Page ' + a + ' of ' + b,
      pageEmpty: 'Page –',
      keys: 'P: listen or pause. ← →: speed. ↑ ↓: volume.',
      opening: 'Opening…',
      noText: 'no text found',
      openFail: e => 'Could not open this EPUB (' + e + '). Check that the file is not DRM-protected.',
      noVoice: 'This browser has no voice. Try Edge or Chrome.',
      noVoicePt: 'No Portuguese voice available',
      noVoiceEn: 'No Google English voice available',
      iframe: 'To hear the book, open this page in a Chrome, Edge, or Safari tab — the iframe preview often blocks speech.',
      voiceFail: w => 'The browser did not start any voice (' + w + '). Quit the browser completely and open it again.',
      voiceRetry: 'That voice did not respond. Trying another…',
      searchFirst: 'Open a book first.',
      searchCount: (n, c) => n + ' result(s) in ' + c + ' chapter(s). Up to 20 per chapter.',
      searchNone: 'No chapter contains that passage.',
      imageAlt: 'Book image',
      imageZoom: 'Click to enlarge',
      codeLabel: 'Code',
      copyCode: 'Copy',
      copiedCode: 'Copied!',
      copyFail: 'Copy failed',
      missingFile: p => 'Missing file: ' + p,
      noResponse: 'no response',
      setChunk: 'Sentences per block',
      setChunkVal: n => n === 1 ? '1 sentence' : n + ' sentences',
      setChunkHelp: 'Groups multiple sentences into one utterance to reduce long pauses at periods on Google voices.',
      setPause: 'Pause between blocks',
      setPauseHelp: 'Adds an extra delay (in ms) after each spoken sentence or block. 0 ms keeps the current default.',
      setPauseMode: 'Punctuation smoothing (Google)',
      setPauseModeOff: 'Off (default)',
      setPauseModeSoft: 'Soft (periods → comma, strip bullets)',
      setPauseModeContinuous: 'Continuous (minimal pauses)',
      setPauseModeHelp: 'Replaces periods, colons, semicolons, dashes, and bullets for speech only (without altering displayed text) to cut long pauses on Google voices.',
      setReset: 'Reset defaults'
    }
  };

  function readSavedLang() {
    try {
      return localStorage.getItem('ui-lang') === 'en' ? 'en' : 'pt';
    } catch {
      return 'pt';
    }
  }

  function saveLang(value) {
    try {
      localStorage.setItem('ui-lang', value);
    } catch {
      /* ignora falha de armazenamento em modo restrito */
    }
  }

  let lang = readSavedLang();
  const t = k => STR[lang][k];

  function applyI18n(opts = {}) {
    const { $, chapters, playing, synth } = global.App;
    document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
    document.title = t('title');
    $('side').setAttribute('aria-label', t('side'));
    $('settings-side').setAttribute('aria-label', t('settings'));
    $('settings-title').textContent = t('settings');
    $('settings-btn').textContent = t('settings');
    $('settings-close').textContent = t('close');
    $('lbl-set-chunk').textContent = t('setChunk');
    $('help-set-chunk').textContent = t('setChunkHelp');
    $('lbl-set-pause').textContent = t('setPause');
    $('help-set-pause').textContent = t('setPauseHelp');
    $('lbl-set-pause-mode').textContent = t('setPauseMode');
    $('help-set-pause-mode').textContent = t('setPauseModeHelp');
    $('set-reset').textContent = t('setReset');
    $('close').textContent = t('close');
    $('lightbox-close').textContent = t('close');
    $('lightbox').setAttribute('aria-label', t('imageAlt'));
    $('q').placeholder = t('searchPh');
    $('find').textContent = t('find');
    $('lbl-open').textContent = t('open');
    $('chap').setAttribute('aria-label', t('chapter'));
    $('voice').setAttribute('aria-label', t('voice'));
    $('lang').setAttribute('aria-label', t('lang'));
    $('lbl-rate').textContent = t('rate');
    $('lbl-vol').textContent = t('vol');
    $('lbl-pitch').textContent = t('pitch');
    $('keys').textContent = t('keys');
    $('play').textContent = playing ? t('pause') : t('play');

    if (!chapters.length) {
      $('book').textContent = t('empty');
    } else {
      global.App.page();
    }

    if (!synth) {
      $('msg').textContent = t('noVoice');
    } else if (self !== top) {
      $('msg').textContent = t('iframe');
    }

    global.App.labels();
    global.App.refreshDynamicLabels?.();
    global.Settings?.renderValues();
    global.TTS?.loadVoices({ forceFirst: !!opts.langChanged });
    if (opts.langChanged && playing) {
      global.TTS?.start(global.App.pos);
    }
    if ($('q').value.trim().length >= 2) global.BookSearch.search();
    saveLang(lang);
  }

  function init() {
    const sel = global.App.$('lang');
    sel.replaceChildren(new Option('Português', 'pt'), new Option('English', 'en'));
    sel.value = lang;
    sel.onchange = () => {
      lang = sel.value;
      applyI18n({ langChanged: true });
    };
    applyI18n();
  }

  global.I18n = {
    STR,
    getLang: () => lang,
    t,
    applyI18n,
    init
  };
})(window);
