(function (global) {
  const $ = id => document.getElementById(id);
  const log = (...args) => console.log('[TTS]', ...args);

  const App = {
    $,
    log,
    synth: global.speechSynthesis,
    zip: null,
    chapters: [],
    words: [],
    pos: 0,
    playing: false,
    show,
    page,
    mark,
    labels,
    refreshDynamicLabels
  };
  global.App = App;

  addEventListener('error', e => log('ERRO JS:', e.message, 'linha', e.lineno));
  log('página carregada. tem speechSynthesis?', !!App.synth, '| dentro de iframe?', self !== top, '|', navigator.userAgent);

  function openLightbox(src, alt, caption) {
    $('lightbox-img').src = src;
    $('lightbox-img').alt = alt || global.I18n.t('imageAlt');
    $('lightbox-cap').textContent = caption || alt || '';
    $('lightbox').hidden = false;
  }

  function closeLightbox() {
    $('lightbox').hidden = true;
    $('lightbox-img').removeAttribute('src');
  }

  function createCodeBlock(block) {
    const { t } = global.I18n;
    const card = document.createElement('figure');
    card.className = 'code-card';

    const head = document.createElement('div');
    head.className = 'code-head';

    const lang = document.createElement('span');
    lang.className = 'code-lang';
    if (block.lang) {
      lang.textContent = block.lang;
    } else {
      lang.dataset.defaultLabel = '1';
      lang.textContent = t('codeLabel');
    }

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'code-copy';
    copyBtn.textContent = t('copyCode');
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(block.code);
        copyBtn.textContent = t('copiedCode');
      } catch {
        copyBtn.textContent = t('copyFail');
      }
      setTimeout(() => {
        copyBtn.textContent = t('copyCode');
      }, 1500);
    };

    head.append(lang, copyBtn);

    const pre = document.createElement('pre');
    pre.className = 'code-block';
    const code = document.createElement('code');
    code.textContent = block.code;
    pre.append(code);

    card.append(head, pre);

    if (block.caption) {
      const cap = document.createElement('figcaption');
      cap.className = 'code-caption';
      cap.textContent = block.caption;
      card.append(cap);
    }

    return card;
  }

  function appendWordSpan(container, wordText, sentenceRef) {
    const span = document.createElement('span');
    span.className = 'w';
    span.textContent = wordText;
    const idx = App.words.length;
    span.onclick = () => global.TTS.start(idx);
    App.words.push({ el: span, t: wordText, s: sentenceRef.value });
    container.append(span);
    if (/[.!?…]["”’»)]*$/.test(wordText) || App.words.length - idx > 60) {
      sentenceRef.value++;
    }
  }

  function refreshDynamicLabels() {
    const { t } = global.I18n;
    for (const el of $('book').querySelectorAll('.code-lang[data-default-label="1"]')) {
      el.textContent = t('codeLabel');
    }
    for (const el of $('book').querySelectorAll('.code-copy')) {
      el.textContent = t('copyCode');
    }
    for (const img of $('book').querySelectorAll('.epub-img')) {
      img.title = t('imageZoom');
      if (img.dataset.defaultAlt === '1') img.alt = t('imageAlt');
    }
  }

  function show(n) {
    App.words = [];
    App.pos = 0;
    $('now').textContent = '';
    $('chap').value = n;

    const sentenceRef = { value: 0 };
    $('book').replaceChildren(
      ...App.chapters[n].parts.map(block => {
        if (block.type === 'image') {
          const fig = document.createElement('figure');
          fig.className = 'epub-figure';
          const img = document.createElement('img');
          img.className = 'epub-img';
          img.src = block.src;
          if (block.alt) {
            img.alt = block.alt;
          } else {
            img.alt = global.I18n.t('imageAlt');
            img.dataset.defaultAlt = '1';
          }
          img.title = global.I18n.t('imageZoom');
          img.loading = 'lazy';
          img.onclick = () => openLightbox(block.src, block.alt, block.caption);
          fig.append(img);
          if (block.caption) {
            const cap = document.createElement('figcaption');
            cap.className = 'epub-caption';
            cap.textContent = block.caption;
            fig.append(cap);
          }
          return fig;
        }

        if (block.type === 'code') {
          return createCodeBlock(block);
        }

        const el = document.createElement(block.h ? 'h2' : 'p');
        const runs = block.runs?.length ? block.runs : [{ text: block.t, code: false }];

        for (const run of runs) {
          const target = run.code ? document.createElement('code') : el;
          if (run.code) target.className = 'inline-code';

          const tokens = run.text.split(/(\s+)/);
          for (const tok of tokens) {
            if (!tok) continue;
            if (/^\s+$/.test(tok)) {
              target.append(' ');
            } else {
              appendWordSpan(target, tok, sentenceRef);
            }
          }

          if (run.code) el.append(target);
        }

        sentenceRef.value++;
        return el;
      })
    );

    scrollTo(0, 0);
    page();
  }

  function countPartWords(b) {
    if (b.type !== 'text' || !b.t) return 0;
    if (b.runs?.length) {
      return b.runs.reduce((n, r) => n + r.text.split(/\s+/).filter(Boolean).length, 0);
    }
    return b.t.split(/\s+/).filter(Boolean).length;
  }

  /* EPUB não tem páginas fixas: contamos uma a cada 250 palavras do livro */
  function page() {
    const n = +$('chap').value;
    const size = c => c.parts.reduce((acc, b) => acc + countPartWords(b), 0);
    const before = App.chapters.slice(0, n).reduce((acc, c) => acc + size(c), 0);
    const total = App.chapters.reduce((acc, c) => acc + size(c), 0);
    $('pg').textContent = total
      ? global.I18n.t('page')(Math.floor((before + App.pos) / 250) + 1, Math.ceil(total / 250))
      : global.I18n.t('pageEmpty');
  }

  function mark(i) {
    const old = App.words[App.pos];
    const w = App.words[i];
    if (!w) return;
    old?.el.classList.remove('on');
    if (!old || old.s !== w.s || !w.el.classList.contains('s')) {
      App.words.forEach(x => x.el.classList.toggle('s', x.s === w.s));
    }
    App.pos = i;
    w.el.classList.add('on');
    $('now').textContent = w.t;
    page();

    const r = w.el.getBoundingClientRect();
    if (r.top < 60 || r.bottom > innerHeight - 310) {
      w.el.scrollIntoView({ block: 'center' });
    }
  }

  function labels() {
    const sep = global.I18n.getLang() === 'pt' ? ',' : '.';
    $('rv').textContent = (+$('rate').value).toFixed(1).replace('.', sep) + '×';
    $('vv').textContent = Math.round($('vol').value * 100) + '%';
  }

  /* espera um instante antes de retomar, para várias teclas seguidas não engasgarem */
  let wait;
  function apply() {
    clearTimeout(wait);
    wait = setTimeout(() => {
      if (App.playing) global.TTS.start(App.pos);
    }, 250);
  }

  function bindEvents() {
    $('file').onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      global.TTS.stop();
      global.BookSearch.clear();
      $('book').textContent = global.I18n.t('opening');

      try {
        const result = await global.EpubParser.parse(file);
        if (!result.chapters.length) throw new Error(global.I18n.t('noText'));
        App.zip = result.zip;
        App.chapters = result.chapters;
        $('chap').replaceChildren(...App.chapters.map((c, i) => new Option(i + 1 + '. ' + c.title, i)));
        $('chap').hidden = false;
        show(0);
      } catch (err) {
        $('chap').hidden = true;
        App.chapters = [];
        App.words = [];
        $('book').textContent = global.I18n.t('openFail')(err.message);
      }
    };

    $('play').onclick = () => (App.playing ? global.TTS.stop() : global.TTS.start(App.pos));
    $('chap').onchange = e => {
      global.TTS.stop();
      show(+e.target.value);
    };

    $('rate').oninput = $('vol').oninput = labels;
    $('rate').onchange = $('vol').onchange = $('pitch').onchange = apply;
    $('voice').onchange = e => {
      if (e.isTrusted) global.TTS.markVoicePicked();
      apply();
    };

    $('find').onclick = () => global.BookSearch.side($('side').hidden);
    $('close').onclick = () => global.BookSearch.side(false);
    $('settings-btn').onclick = () => global.Settings.side($('settings-side').hidden);
    $('settings-close').onclick = () => global.Settings.side(false);
    $('q').oninput = global.BookSearch.search;
    $('lightbox').onclick = e => {
      if (e.target === $('lightbox') || e.target === $('lightbox-img')) closeLightbox();
    };
    $('lightbox-close').onclick = closeLightbox;

    addEventListener(
      'keydown',
      e => {
        if (!$('lightbox').hidden) {
          if (e.key === 'Escape') closeLightbox();
          return;
        }
        if (e.key === 'Escape' && (!$('side').hidden || !$('settings-side').hidden)) {
          global.BookSearch.side(false);
          global.Settings.side(false);
          return;
        }
        if (e.target.id === 'q') return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const step = {
          ArrowRight: ['rate', 1],
          ArrowLeft: ['rate', -1],
          ArrowUp: ['vol', 1],
          ArrowDown: ['vol', -1]
        }[e.key];

        if (step && e.target.closest('#settings-side')) return;

        if (e.key.toLowerCase() === 'p') {
          e.preventDefault();
          if (!e.repeat && App.words.length) $('play').onclick();
        } else if (step) {
          e.preventDefault();
          step[1] > 0 ? $(step[0]).stepUp() : $(step[0]).stepDown();
          labels();
          apply();
        }
      },
      true
    );

    addEventListener('pagehide', () => {
      global.TTS.stop();
      global.EpubParser.revokeAssets();
    });
  }

  global.Settings.init();
  global.TTS.init();
  global.I18n.init();
  bindEvents();
})(window);
